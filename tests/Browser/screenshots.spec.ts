import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { env } from './env'
import { logIn, oriel } from './support'

/**
 * The README's screenshots, from the seeded browser database: `SCREENSHOTS=1 npx playwright test screenshots`
 * (after `npm run build`). Skipped otherwise, so the stories never rewrite them.
 */
test.skip(!process.env.SCREENSHOTS, 'set SCREENSHOTS=1 to capture the README screenshots')
// Dark, as the README has always shown it; the light ones set their own context.
test.use({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })

const dir = join(import.meta.dirname, '..', '..', 'docs', 'screenshots')

async function shoot(page: Page, name: string): Promise<void> {
  // Covers are lazy-loaded: bring each into view and wait for its bytes.
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded()
    await expect(image).toHaveJSProperty('complete', true)
  }
  await page.screenshot({ path: join(dir, `${name}.png`), fullPage: true, animations: 'disabled' })
}

/** A live post of Mira's with a cover: the post page and the editor show it. */
function miraPost(): { id: number; slug: string } {
  const db = new DatabaseSync(env.DB_DATABASE!)
  const post = db
    .prepare(
      `select posts.id, posts.slug from posts join users on users.id = posts.user_id
       where users.email = 'mira@example.com' and posts.cover_path is not null and posts.deleted_at is null
         and posts.published_at <= datetime('now')
       order by (select count(*) from comments where comments.post_id = posts.id) desc, posts.id limit 1`,
    )
    .get() as unknown as { id: number; slug: string }
  db.close()
  return post
}

test('the README screenshots', async ({ browser, page }) => {
  test.setTimeout(120_000)
  const post = miraPost()

  // Two readers comment on Mira's post, so her bell and notifications page have something to show.
  for (const [email, body] of [
    ['priya@example.com', 'This is the clearest explanation of it I have read.'],
    ['tomas@example.com', 'We moved our app to this pattern last week. No regrets.'],
  ] as const) {
    const context = await browser.newContext()
    const reader = await context.newPage()
    await logIn(reader, email)
    await reader.goto(`/posts/${post.slug}`)
    await reader.getByLabel('Add a comment').fill(body)
    await reader.getByRole('button', { name: 'Post comment' }).click()
    await expect(reader.getByRole('status')).toHaveText('Comment posted.')
    await context.close()
  }
  oriel('queue:work', '--stop-when-empty')

  await page.goto('/login')
  await shoot(page, 'login')
  await page.goto('/')
  await shoot(page, 'home')
  await page.goto(`/posts/${post.slug}`)
  await shoot(page, 'post')

  await logIn(page, 'mira@example.com')
  await shoot(page, 'dashboard')
  await page.goto(`/posts/${post.id}/edit`)
  await shoot(page, 'editor')
  await page.goto('/notifications')
  await shoot(page, 'notifications')
  await page.goto('/settings/appearance')
  await shoot(page, 'appearance')

  const admin = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })
  const adminPage = await admin.newPage()
  await logIn(adminPage, 'admin@example.com')
  await adminPage.goto('/admin/posts')
  await shoot(adminPage, 'admin-posts')
  await adminPage.goto('/admin/comments')
  await shoot(adminPage, 'admin-comments')
  await admin.close()

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark' })
  const phone = await mobile.newPage()
  await phone.goto('/')
  await shoot(phone, 'home-mobile')
  await mobile.close()

  // The same blog in light: the home page and the admin.
  const light = await browser.newContext({ viewport: { width: 1280, height: 800 }, colorScheme: 'light' })
  const lightPage = await light.newPage()
  await lightPage.goto('/')
  await shoot(lightPage, 'home-light')
  await logIn(lightPage, 'admin@example.com')
  await lightPage.goto('/admin/posts')
  await shoot(lightPage, 'admin-posts-light')
  await light.close()
})
