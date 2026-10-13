import { RefreshDatabase } from '@orieljs/framework/testing'
import { expect, test } from 'vitest'
import { User } from '../../../app/Models/User'
import { TestCase } from '../../TestCase'

const t = TestCase.boot({ uses: [RefreshDatabase] })

/** The admin's <html> tag, its inline script and its theme switch, for a given `appearance` cookie. */
async function admin(cookie: string): Promise<{ html: string; script: string | undefined; content: string }> {
  t.actingAs(await User.factory().admin().create())
  t.withUnencryptedCookie('appearance', cookie)
  const content = String((await t.get('/admin')).assertOk().getContent())
  return { html: /<html[^>]*>/.exec(content)![0], script: /<script>([^<]*)<\/script>/.exec(content)?.[1], content }
}

test('the admin is dark from the server when the cookie says Dark, with no script', async () => {
  const { html, script } = await admin('dark')
  expect(html).toBe('<html class="dark" lang="en">')
  expect(script).toBeUndefined()
})

test('the admin follows the system on System, or on an unknown value, with the script first in <head>', async () => {
  for (const cookie of ['system', 'sepia']) {
    const { html, script, content } = await admin(cookie)
    expect(html, cookie).toBe('<html lang="en">')
    expect(script, cookie).toContain("prefers-color-scheme: dark")
    expect(content.indexOf('<script>'), cookie).toBeLessThan(content.indexOf('<title>'))
  }
})

test('the admin nav has the Light / Dark / System switch, with the current choice pressed', async () => {
  const { content } = await admin('light')
  expect(content).toContain('aria-label="Theme"')
  expect(content).toMatch(/<button[^>]*data-appearance="light"[^>]*aria-pressed="true"/)
  expect(content).toMatch(/<button[^>]*data-appearance="dark"[^>]*aria-pressed="false"/)
})
