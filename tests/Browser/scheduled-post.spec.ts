import { expect, test } from '@playwright/test'
import { toLocalInput } from '../../resources/js/lib/dates'
import { failOnConsoleErrors, logIn } from './support'

// UTC+14: the writer's zone is far from the server's.
test.use({ timezoneId: 'Pacific/Kiritimati' })

test('a post scheduled a few seconds ahead stays off the home page until its time comes', async ({ page }) => {
  test.setTimeout(75_000)
  failOnConsoleErrors(page)
  await logIn(page, 'tomas@example.com')

  await page.goto('/posts/create')
  await page.getByLabel('Title').fill('A post from the near future')
  await page.getByLabel('Excerpt').fill('It goes live by itself.')
  await page.getByLabel('Body (Markdown)').fill('No job publishes it: the home page asks for posts whose time has come.')
  await page.getByRole('button', { name: 'Schedule for…' }).click()
  // Twenty seconds from now (seconds count: step="1"), written as the browser's clock reads it. The browser's zone
  // is far from the server's, so only a correct conversion to UTC makes the post go live on time.
  await page.getByLabel('Publish on').fill(await page.evaluate(toLocalInput, new Date(Date.now() + 20_000).toISOString()))
  await page.getByRole('button', { name: 'Schedule', exact: true }).click()

  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('status')).toHaveText('Post scheduled.')
  await expect(page.getByRole('region', { name: /^Scheduled/ }).getByRole('link', { name: 'A post from the near future', exact: true })).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('link', { name: 'A post from the near future' })).toHaveCount(0)

  await expect(async () => {
    await page.goto('/')
    await expect(page.getByRole('article').first().getByRole('heading', { name: 'A post from the near future' })).toBeVisible({ timeout: 1_000 })
  }).toPass({ timeout: 45_000 })
})
