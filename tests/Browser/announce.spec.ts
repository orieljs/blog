import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from '@playwright/test'
import { env, runtime } from './env'
import { failOnConsoleErrors, logIn, oriel } from './support'

/**
 * Runs the queue worker until the queue is empty and returns what the log mailer wrote. The other stories keep mail in
 * memory; this one sends it to the log, on stderr, so it reads exactly this run's mail rather than the shared
 * storage/logs/oriel.log.
 */
function workTheQueue(): string {
  const worker = spawnSync(runtime, ['oriel', 'queue:work', '--stop-when-empty', '--memory=512'], {
    cwd: join(import.meta.dirname, '..', '..'),
    env: { ...env, MAIL_MAILER: 'log', MAIL_LOG_CHANNEL: 'stderr' },
    encoding: 'utf8',
  })
  expect(worker.status, worker.stderr).toBe(0)
  return worker.stderr
}

interface Scheduled {
  id: number
  title: string
  slug: string
  user_id: number
  email: string
}

test('a scheduled post that comes due is announced: its author is mailed and notified', async ({ page }) => {
  failOnConsoleErrors(page)
  // The browser tests' own database, which the server has open too (SQLite takes turns).
  const db = new DatabaseSync(env.DB_DATABASE!)
  try {
    // The scheduled post furthest away, so a story about the next one to go live can use that one.
    const found = db
      .prepare(
        `select posts.id, posts.title, posts.slug, posts.user_id, users.email from posts join users on users.id = posts.user_id
         where posts.published_at > datetime('now') and posts.announced_at is null order by posts.published_at desc limit 1`,
      )
      .get() as Scheduled | undefined
    expect(found, 'a scheduled, unannounced post in the seed').toBeTruthy()
    const post = found!
    // Other posts may go live in the same run (another story's, or the seed's next one), so every check is on this one.
    const announcedAt = () => {
      const row = db.prepare('select announced_at from posts where id = ?').get(post.id) as { announced_at: string | null }
      return row.announced_at
    }
    const notifications = () =>
      db
        .prepare(`select data from notifications where type = 'PostLive' and notifiable_id = ? and instr(data, ?) > 0`)
        .all(post.user_id, `"url":"/posts/${post.slug}"`) as Array<{ data: string }>

    await logIn(page, 'admin@example.com')
    await page.goto('/admin/posts')
    await page.getByLabel('Show').selectOption('scheduled')
    await expect(page.getByRole('listitem').filter({ hasText: post.title })).toContainText('Scheduled for')

    // Its time comes: the post is live from now on, without any job (the published() scope compares with now).
    db.prepare(`update posts set published_at = datetime('now', '-1 minute') where id = ?`).run(post.id)

    // What the scheduler runs every minute, then the worker that sends the queued listener's notification.
    expect(oriel('posts:announce')).toMatch(/Announced \d+ posts?\./)
    const announced = announcedAt()
    expect(announced, 'the post is marked announced').not.toBeNull()
    const mail = workTheQueue()

    expect(notifications().map((row) => JSON.parse(row.data))).toEqual([{ message: `“${post.title}” is live`, url: `/posts/${post.slug}` }])
    expect(mail).toContain(`To: ${post.email}`)
    expect(mail).toContain('Subject: Your post is live')
    expect(mail).toContain(`Read your post: ${env.APP_URL}/posts/${post.slug}`)

    // The admin sees it published now, and on the overview's recent activity.
    await page.getByLabel('Show').selectOption('published')
    await expect(page.getByRole('listitem').filter({ hasText: post.title })).toContainText('Published')
    await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Overview' }).click()
    await expect(page.getByText(`“${post.title}” went live, by`)).toBeVisible()

    // Announced once: the next run and the next worker leave this post alone.
    oriel('posts:announce')
    workTheQueue()
    expect(notifications()).toHaveLength(1)
    expect(announcedAt()).toBe(announced)
  } finally {
    db.close()
  }
})
