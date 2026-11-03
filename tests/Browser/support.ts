import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { expect, type Page } from '@playwright/test'
import { env, runtime } from './env'

const root = join(import.meta.dirname, '..', '..')

/**
 * The browser tests' database, which the server has open too. SQLite lets one connection write at a time, and without a
 * timeout a statement that meets the server's write (a session being saved) fails at once with "database is locked".
 */
export function openDatabase(): DatabaseSync {
  return new DatabaseSync(env.DB_DATABASE!, { timeout: 5_000 })
}

/** Runs `oriel <args>` against the browser tests' database (queue:work --stop-when-empty, posts:announce, ...). */
export function oriel(...args: string[]): string {
  return execFileSync(runtime, ['oriel', ...args], { cwd: root, env, encoding: 'utf8' })
}

/** Logs in through the login page. Every seeded account's password is "password". */
export async function logIn(page: Page, email: string, password = 'password'): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
}

/** Fails the test on any console error or uncaught page error. */
export function failOnConsoleErrors(page: Page): void {
  page.on('console', (message) => {
    if (message.type() === 'error') throw new Error(`console error: ${message.text()}`)
  })
  page.on('pageerror', (error) => {
    throw error
  })
}
