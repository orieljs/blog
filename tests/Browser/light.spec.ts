import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

/**
 * Text on the page that is hard to see: its colour against the first solid background behind it is under 3:1 (the
 * floor for anything, even large text). Text over a gradient or an image is left out: a gradient has no one colour.
 */
const script = readFileSync(join(import.meta.dirname, 'faint-text.js'), 'utf8')

async function faintText(page: Page): Promise<string[]> {
  return page.evaluate<string[]>(script)
}

test.use({ colorScheme: 'light' })

test('in light, every page has readable text: the reading pages, the author pages and the admin', async ({ page, context }) => {
  failOnConsoleErrors(page)
  await context.addCookies([{ name: 'appearance', value: 'light', url: test.info().project.use.baseURL! }])

  const pages = ['/', '/tags/routing']
  for (const path of pages) {
    await page.goto(path)
    expect(await faintText(page), path).toEqual([])
  }
  await page.goto('/')
  await page.locator('a[href^="/posts/"]').first().click()
  expect(await faintText(page), page.url()).toEqual([])

  await logIn(page, 'admin@example.com')
  for (const path of ['/dashboard', '/notifications', '/posts/create', '/settings/profile', '/settings/appearance', '/admin', '/admin/posts', '/admin/comments', '/admin/tags', '/admin/users']) {
    await page.goto(path)
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
    expect(await faintText(page), path).toEqual([])
  }
})
