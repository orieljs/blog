import { expect, test } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

// The system is dark, so Light is a real choice and System shows dark.
test.use({ colorScheme: 'dark' })

test('the theme chosen in settings holds in the admin and back, and the admin can change it', async ({ page }) => {
  failOnConsoleErrors(page)
  const html = page.locator('html')
  await logIn(page, 'admin@example.com')

  // New visitors follow the system: dark.
  await expect(html).toHaveClass(/\bdark\b/)

  await page.goto('/settings/appearance')
  await page.getByRole('group', { name: 'Appearance' }).getByRole('button', { name: 'Light', exact: true }).click()
  await expect(html).not.toHaveClass(/\bdark\b/)

  // The admin is a separate document (a full page load); it reads the same cookie.
  await page.goto('/admin')
  await expect(html).not.toHaveClass(/\bdark\b/)
  await expect(page.getByRole('button', { name: 'Light theme' })).toHaveAttribute('aria-pressed', 'true')

  // Moving within the admin swaps the page with o:navigate: the theme stays.
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Posts' }).click()
  await expect(page).toHaveURL(/\/admin\/posts$/)
  await expect(html).not.toHaveClass(/\bdark\b/)

  // The admin's own switch changes it, for the React pages too.
  await page.getByRole('button', { name: 'Dark theme' }).click()
  await expect(html).toHaveClass(/\bdark\b/)
  await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true')
  await page.goto('/')
  await expect(html).toHaveClass(/\bdark\b/)

  // Back to System for the stories that follow.
  await page.goto('/settings/appearance')
  await page.getByRole('group', { name: 'Appearance' }).getByRole('button', { name: 'System', exact: true }).click()
})
