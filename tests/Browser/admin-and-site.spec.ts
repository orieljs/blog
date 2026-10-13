import { DatabaseSync } from 'node:sqlite'
import { expect, test } from '@playwright/test'
import { env } from './env'
import { failOnConsoleErrors, logIn, oriel } from './support'

test('the header takes an admin to /admin, and View site brings them back', async ({ page }) => {
  failOnConsoleErrors(page)
  await logIn(page, 'admin@example.com')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Admin' }).click()
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()

  await page.getByRole('link', { name: 'View site' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test('a comment the admin hides leaves the post page, and comes back with Restore', async ({ page }) => {
  const db = new DatabaseSync(env.DB_DATABASE!)
  // The newest visible comment on a live post: the first row of the admin's list.
  const row = db
    .prepare(
      `select comments.id, posts.slug from comments join posts on posts.id = comments.post_id
       where comments.deleted_at is null and posts.published_at <= datetime('now')
       order by comments.created_at desc, comments.id desc limit 1`,
    )
    .get() as unknown as { id: number; slug: string }
  db.close()

  failOnConsoleErrors(page)
  await logIn(page, 'admin@example.com')
  await page.goto(`/posts/${row.slug}`)
  await expect(page.locator(`#comment-${row.id}`)).toBeVisible()

  await page.goto('/admin/comments')
  // Hide asks first (o:confirm); accept it.
  page.once('dialog', (dialog) => dialog.accept())
  await page.locator(`li[o\\:key="comment-${row.id}"]`).getByRole('button', { name: /^Hide comment/ }).click()
  await expect(page.getByRole('status')).toHaveText(/^Hid the comment by /)
  await page.goto(`/posts/${row.slug}`)
  await expect(page.locator(`#comment-${row.id}`)).toHaveCount(0)

  await page.goto('/admin/comments')
  await page.getByLabel('Show').selectOption('hidden')
  await page.locator(`li[o\\:key="comment-${row.id}"]`).getByRole('button', { name: /^Restore/ }).click()
  await expect(page.getByRole('status')).toHaveText(/^Restored the comment by /)
  await page.goto(`/posts/${row.slug}`)
  await expect(page.locator(`#comment-${row.id}`)).toBeVisible()
})

test("a scheduled post's author hears it is live under the bell, and the link opens it", async ({ page }) => {
  const db = new DatabaseSync(env.DB_DATABASE!)
  const post = db
    .prepare(
      `select posts.id, posts.title, posts.slug, users.email from posts join users on users.id = posts.user_id
       where posts.published_at > datetime('now') and posts.announced_at is null order by posts.published_at limit 1`,
    )
    .get() as unknown as { id: number; title: string; slug: string; email: string }
  db.prepare(`update posts set published_at = datetime('now', '-1 minute') where id = ?`).run(post.id)
  db.close()
  oriel('posts:announce')
  oriel('queue:work', '--stop-when-empty')

  failOnConsoleErrors(page)
  await logIn(page, post.email)
  const bell = page.getByRole('link', { name: /^Notifications, \d+ unread$/ })
  const unread = Number((await bell.getAttribute('aria-label'))!.match(/(\d+) unread$/)![1])
  await bell.click()
  await page.getByRole('link', { name: `“${post.title}” is live` }).click()
  await expect(page).toHaveURL(new RegExp(`/posts/${post.slug}$`))

  // Opening it marked it read: the bell counts one fewer.
  const after = unread === 1 ? 'Notifications' : `Notifications, ${unread - 1} unread`
  await expect(page.getByRole('link', { name: after, exact: true })).toBeVisible()
})

test('Publish now in the editor is announced by the next posts:announce', async ({ page }) => {
  failOnConsoleErrors(page)
  await logIn(page, 'mira@example.com')
  await page.goto('/posts/create')
  await page.getByLabel('Title').fill('Announced by the scheduler')
  await page.getByLabel('Excerpt').fill('A post published from the editor.')
  await page.getByLabel('Body (Markdown)').fill('Hello.')
  await page.getByRole('button', { name: 'Publish now' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)

  expect(oriel('posts:announce')).toMatch(/Announced \d+ posts?\./)
  const db = new DatabaseSync(env.DB_DATABASE!)
  const announced = db.prepare(`select announced_at from posts where slug = 'announced-by-the-scheduler'`).get() as { announced_at: string | null }
  db.close()
  expect(announced.announced_at).not.toBeNull()
})
