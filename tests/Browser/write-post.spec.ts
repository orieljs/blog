import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

const cover = join(import.meta.dirname, '..', '..', 'database', 'seeders', 'covers', 'violet-hour.png')

const body = [
  '# A top-level heading',
  '## How it works',
  'Some **bold** text, and `code`.',
  '<script>window.injected = true</script>',
  '<img src="/missing.png" onerror="window.injected = true">',
  '[A link that runs code](javascript:window.injected=true)',
].join('\n\n')

test('an author writes a post with a cover, publishes it, and readers see it rendered from Markdown', async ({ page }) => {
  failOnConsoleErrors(page)
  const sent: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/posts') sent.push(request.url())
  })
  await logIn(page, 'mira@example.com')

  await page.getByRole('link', { name: 'Write a post' }).click()
  await expect(page.getByRole('link', { name: 'Write a post' })).toHaveAttribute('aria-current', 'page')
  await page.getByLabel('Title').fill('Markdown, and nothing else')
  // A failed save moves focus to the first field with a message, so the writer sees it.
  await page.getByRole('button', { name: 'Publish now' }).click()
  await expect(page.getByLabel('Excerpt')).toBeFocused()
  await expect(page.getByLabel('Excerpt')).toHaveAccessibleDescription('The excerpt field is required.')
  await expect(page.getByText('The excerpt field is required.')).toBeVisible()
  // Enter in a field sends nothing: each action is its own button (counted below).
  await page.getByLabel('Title').press('Enter')
  await page.getByLabel('Excerpt').fill('Raw HTML in a post stays text.')
  await page.getByLabel('Body (Markdown)').fill(body)
  await page.getByRole('tab', { name: 'Preview' }).click()
  await expect(page.getByRole('tabpanel').getByRole('heading', { name: 'How it works' })).toBeVisible()
  await page.getByRole('tab', { name: 'Write' }).click()
  await page.getByLabel('Security').check()
  await page.getByLabel('Cover image').setInputFiles(cover)
  await page.getByRole('button', { name: 'Publish now' }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('status')).toHaveText('Post published.')
  // The failed save and this one: an Enter that sent the form would make it three.
  expect(sent).toHaveLength(2)
  await expect(page.getByRole('region', { name: /^Published/ }).getByRole('link', { name: 'Markdown, and nothing else', exact: true })).toBeVisible()

  // The newest post leads the home page, its cover loaded from the public disk.
  await page.goto('/')
  const lead = page.getByRole('article').first()
  await expect(lead.getByRole('heading', { name: 'Markdown, and nothing else' })).toBeVisible()
  const image = lead.locator('img')
  await expect(image).toHaveAttribute('src', /\/storage\/covers\/\w{40}\.png$/)
  await expect.poll(() => image.evaluate((element) => (element as { naturalWidth: number }).naturalWidth)).toBe(1600)

  await lead.getByRole('link', { name: 'Markdown, and nothing else' }).click()
  await expect(page).toHaveURL(/\/posts\/markdown-and-nothing-else$/)
  await expect(page).toHaveTitle(/^Markdown, and nothing else – /)
  // A # heading sits under the post's title, which stays the page's only h1; the post's body is the block it sits in.
  const firstHeading = page.getByRole('heading', { level: 2, name: 'A top-level heading' })
  await expect(firstHeading).toBeVisible()
  const article = firstHeading.locator('xpath=..')
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
  await expect(article.getByRole('heading', { name: 'How it works' })).toBeVisible()
  await expect(article.locator('strong')).toHaveText('bold')
  await expect(article.locator('code')).toHaveText('code')
  // Raw HTML is shown as text, never run; the javascript: link loses its address.
  await expect(article.locator('script, img')).toHaveCount(0)
  await expect(article).toContainText('<script>window.injected = true</script>')
  await expect(article.getByText('A link that runs code')).not.toHaveAttribute('href', /javascript/)
  expect(await page.evaluate(() => (globalThis as { injected?: boolean }).injected)).toBeUndefined()
  await expect(page.getByRole('link', { name: 'Security' })).toBeVisible()
})
