import { expect, test } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

test('an admin hides a comment and restores it, and each change is announced', async ({ page }) => {
  failOnConsoleErrors(page)
  await logIn(page, 'admin@example.com')
  await page.goto('/admin')

  // Within the admin the nav moves with o:navigate, keeping the Live runtime.
  await page.getByRole('navigation', { name: 'Admin' }).getByRole('link', { name: 'Comments' }).click()
  await expect(page).toHaveURL(/\/admin\/comments$/)
  await expect(page).toHaveTitle(/^Comments – Admin – /)
  await expect(page.getByRole('link', { name: 'Comments' })).toHaveAttribute('aria-current', 'page')
  const status = page.getByRole('status')
  await expect(status).toBeEmpty()

  // The newest comment: its button names the writer and the post ("Hide comment by Mira Okafor on “…”").
  const hide = page.getByRole('button', { name: /^Hide comment by / }).first()
  const subject = (await hide.textContent())!.replace(/^Hide comment by /, '')
  const hideIt = page.getByRole('button', { name: `Hide comment by ${subject}`, exact: true })
  const before = await hideIt.count()

  // Hide asks first (o:confirm); accept it.
  page.once('dialog', (dialog) => dialog.accept())
  await hide.click()
  await expect(status).toHaveText(`Hid the comment by ${subject}.`)
  await expect(hideIt).toHaveCount(before - 1)

  await page.getByLabel('Show').selectOption('hidden')
  const restore = page.getByRole('button', { name: `Restore the comment by ${subject}`, exact: true })
  await expect(restore).toHaveCount(1)

  await restore.click()
  await expect(status).toHaveText(`Restored the comment by ${subject}.`)
  await expect(page.getByText('No hidden comments.')).toBeVisible()

  await page.getByLabel('Show').selectOption('visible')
  await expect(hideIt).toHaveCount(before)
})

test('an admin renames a tag in place: type over the name, press Enter, and the address follows', async ({ page }) => {
  failOnConsoleErrors(page)
  await logIn(page, 'admin@example.com')
  await page.goto('/admin/tags')
  const status = page.getByRole('status')
  const field = page.getByLabel('Name of the tag Tooling')

  // A name another tag has is refused, and the message is tied to the field.
  await field.fill('Routing')
  await field.press('Enter')
  await expect(page.getByText('The name has already been taken.')).toBeVisible()
  await expect(field).toHaveAttribute('aria-invalid', 'true')

  await field.fill('Developer tooling')
  await field.press('Enter')
  await expect(status).toHaveText('Renamed “Tooling” to “Developer tooling”.')
  await expect(page.getByText('at /tags/developer-tooling.')).toBeVisible()
  const renamed = page.getByLabel('Name of the tag Developer tooling')
  await expect(renamed).not.toHaveAttribute('aria-invalid')

  // Back to the seeded name, so the other stories find their tag.
  await renamed.fill('Tooling')
  await renamed.press('Enter')
  await expect(status).toHaveText('Renamed “Developer tooling” to “Tooling”.')
})

test('a reader is refused the admin pages', async ({ page }) => {
  await logIn(page, 'mira@example.com')

  for (const path of ['/admin/posts', '/admin/comments', '/admin/tags', '/admin/users']) {
    expect((await page.goto(path))?.status(), path).toBe(403)
  }
})
