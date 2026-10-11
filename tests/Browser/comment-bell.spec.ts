import { expect, test, type Page } from '@playwright/test'
import { failOnConsoleErrors, logIn, oriel } from './support'

const post = '/posts/routes-that-read-like-a-table-of-contents'

/** The unread count the bell's name gives: "Notifications, 2 unread", or just "Notifications" for none. */
async function unread(page: Page): Promise<number> {
  const name = await page.getByRole('link', { name: /^Notifications(, \d+ unread)?$/ }).getAttribute('aria-label')
  return Number(name?.match(/, (\d+) unread$/)?.[1] ?? 0)
}

test("a reader's comments reach the author's bell through the queue; opening one marks it read, Mark all as read the rest", async ({ browser }) => {
  // Two people, two browser contexts: Priya reads Tomás's post and comments on it twice.
  const [readers, authors] = [await browser.newContext(), await browser.newContext()]
  try {
    // The stories share one database: deliver anything already queued, then note Tomás's count before the comments.
    oriel('queue:work', '--stop-when-empty', '--memory=512')
    const author = await authors.newPage()
    failOnConsoleErrors(author)
    await logIn(author, 'tomas@example.com')
    const before = await unread(author)

    const reader = await readers.newPage()
    failOnConsoleErrors(reader)
    await logIn(reader, 'priya@example.com')
    await reader.goto(post)
    await reader.getByLabel('Add a comment').fill('Route groups finally clicked for me.')
    await reader.getByRole('button', { name: 'Post comment' }).click()
    await expect(reader.getByRole('status')).toHaveText('Comment posted.')
    await expect(reader.getByRole('listitem').filter({ hasText: 'Route groups finally clicked for me.' })).toBeVisible()
    await expect(reader.getByLabel('Add a comment')).toHaveValue('')
    await reader.getByLabel('Add a comment').fill('The prefixes too.')
    await reader.getByRole('button', { name: 'Post comment' }).click()
    await expect(reader.getByRole('listitem').filter({ hasText: 'The prefixes too.' })).toBeVisible()

    // NewComment is queued: the worker sends it (the mail kept in memory) and stores the row the bell counts.
    oriel('queue:work', '--stop-when-empty', '--memory=512')

    await author.reload()
    await author.getByRole('link', { name: `Notifications, ${before + 2} unread` }).click()
    await expect(author).toHaveTitle(/^Notifications – /)
    const notification = author.getByRole('link', { name: /^Priya Raman commented on “Routes that read like a table of contents”/ }).first()
    await expect(notification).toBeVisible()

    // Opening the notification leads to the comment, and marks it read: the bell counts one fewer.
    await notification.click()
    await expect(author).toHaveURL(/\/posts\/routes-that-read-like-a-table-of-contents#comment-\d+$/)
    await expect(author.getByText('Route groups finally clicked for me.')).toBeVisible()
    await expect(author.getByRole('link', { name: `Notifications, ${before + 1} unread`, exact: true })).toBeVisible()

    await author.goto('/notifications')
    await author.getByRole('button', { name: 'Mark all as read' }).click()
    await expect(author.getByRole('status')).toHaveText('All notifications marked as read.')
    await expect(author.getByRole('link', { name: 'Notifications', exact: true })).toBeVisible()
    await expect(author.getByRole('button', { name: 'Mark all as read' })).toHaveCount(0)

    // The reader takes their second comment back, and is told so where they clicked.
    reader.once('dialog', (dialog) => void dialog.accept())
    await reader.getByRole('listitem').filter({ hasText: 'The prefixes too.' }).getByRole('button', { name: /^Delete/ }).click()
    await expect(reader.getByRole('status')).toHaveText('Comment deleted.')
    await expect(reader.getByText('The prefixes too.')).toHaveCount(0)
  } finally {
    await readers.close()
    await authors.close()
  }
})
