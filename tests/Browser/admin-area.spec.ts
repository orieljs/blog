import { expect, test } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

test('the admin area loads its own Live runtime inside the React app', async ({ page }) => {
  failOnConsoleErrors(page)
  await logIn(page, 'admin@example.com')

  await page.goto('/admin')

  await expect(page).toHaveTitle(/^Overview – Admin – /)
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await expect(page.getByText('Published posts', { exact: true })).toBeVisible()
  // The runtime took the component over: Live adds its id to the element it manages.
  await expect(page.locator('[o\\:id]')).toHaveCount(1)
})

test('a reader is refused the admin area', async ({ page }) => {
  await logIn(page, 'mira@example.com')

  const response = await page.goto('/admin')

  expect(response?.status()).toBe(403)
})

test('Log out in the admin area signs the admin out and goes home', async ({ page }) => {
  await logIn(page, 'admin@example.com')
  await page.goto('/admin')

  await page.getByRole('button', { name: 'Log out' }).click()

  await expect(page).toHaveURL(/\/$/)
  expect((await page.goto('/admin'))?.url()).toMatch(/\/login$/)
})
