import { expect, test } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

test('the header’s links look alike, and the one for the current page or section is marked', async ({ page }) => {
  failOnConsoleErrors(page)
  const nav = page.getByRole('navigation', { name: 'Main' })

  // Alike: the same classes, whatever a production build calls them.
  await page.goto('/')
  const linkClass = await nav.getByRole('link', { name: 'Log in' }).getAttribute('class')
  expect(linkClass).toBeTruthy()
  await page.goto('/login')
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Log in' })).toHaveCount(0)

  await logIn(page, 'mira@example.com')
  for (const name of ['Dashboard', 'Settings']) await expect(nav.getByRole('link', { name, exact: true })).toHaveAttribute('class', linkClass!)
  await expect(nav.getByRole('link', { name: 'Dashboard', exact: true })).toHaveAttribute('aria-current', 'page')

  // Settings is a section: each of its tabs marks it, Appearance too.
  for (const path of ['/settings/profile', '/settings/password', '/settings/appearance']) {
    await page.goto(path)
    await expect(nav.getByRole('link', { name: 'Settings', exact: true }), path).toHaveAttribute('aria-current', 'true')
    await expect(nav.getByRole('link', { name: 'Dashboard', exact: true }), path).not.toHaveAttribute('aria-current')
  }
})
