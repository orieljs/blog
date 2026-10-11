import { join } from 'node:path'

/** Where the browser tests serve the app: their own port and SQLite file, so `npm run dev` can keep running. */
export const port = Number(process.env.BROWSER_PORT ?? 8100)
/** `node` or `bun`: which runtime serves the app (Playwright itself runs on Node). */
export const runtime = process.env.BROWSER_RUNTIME === 'bun' ? 'bun' : 'node'
export const baseURL = `http://127.0.0.1:${port}`

const root = join(import.meta.dirname, '..', '..')

/** The environment of the server and of every command a test runs. */
export const env: Record<string, string> = {
  ...(process.env as Record<string, string>),
  APP_URL: baseURL,
  DB_CONNECTION: 'sqlite',
  DB_DATABASE: join(root, 'database', 'browser.sqlite'),
  QUEUE_CONNECTION: 'database',
  // Mail stays in memory: the stories don't read it (one that does sets the log mailer for its own worker).
  MAIL_MAILER: 'array',
}
