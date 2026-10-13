import { expect, test } from '@playwright/test'
import { failOnConsoleErrors, logIn } from './support'

test('Delete asks first: dismissing keeps the post, accepting moves it to the deleted posts', async ({ page }) => {
  failOnConsoleErrors(page)
  await logIn(page, 'admin@example.com')
  await page.goto('/admin/posts')

  const remove = page.getByRole('button', { name: /^Delete “/ }).first()
  const title = (await remove.textContent())!.replace(/^Delete “/, '').replace(/”$/, '')
  const row = page.getByRole('listitem').filter({ hasText: title })
  const status = page.getByRole('status')

  // Dismissed: nothing is sent, so the post stays and nothing is said.
  const asked: string[] = []
  page.once('dialog', async (dialog) => {
    asked.push(dialog.message())
    await dialog.dismiss()
  })
  await remove.click()
  expect(asked).toEqual([`Delete “${title}”? You can restore it from the deleted posts.`])
  await page.waitForTimeout(500)
  await expect(row).toHaveCount(1)
  await expect(status).toBeEmpty()

  // Accepted: deleted, and listed under the deleted posts.
  page.once('dialog', (dialog) => dialog.accept())
  await remove.click()
  await expect(status).toHaveText(`“${title}” was deleted. Restore it from the deleted posts.`)
  await expect(row).toHaveCount(0)
  await page.getByLabel('Show').selectOption('deleted')
  const restore = page.getByRole('button', { name: `Restore “${title}”`, exact: true })
  await expect(restore).toHaveCount(1)

  // Restore asks nothing; the stories that follow share this database, so the post goes back.
  await restore.click()
  await expect(status).toHaveText(`“${title}” was restored.`)
})
