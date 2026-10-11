import { TESTING_ENVIRONMENT } from '@orieljs/framework/testing'
import { decorators } from '@orieljs/vite'
import { defineConfig } from 'vitest/config'

/**
 * SQLite in memory by default. TEST_DB_CONNECTION and TEST_DB_URL run the suite on a server database instead (CI does
 * this for Postgres); its test files then run one at a time, since they share that database.
 */
const url = process.env.TEST_DB_URL
const server = url ? { DB_CONNECTION: process.env.TEST_DB_CONNECTION ?? 'pgsql', DB_URL: url, DB_DATABASE: new URL(url).pathname.slice(1) } : {}

export default defineConfig({
  // Lowers TC39 decorators (Live's @On, @Locked, @Computed): Node can't run them yet.
  plugins: [decorators()],
  // Vitest runs the dev JSX runtime by default; the framework only exports jsx-runtime.
  oxc: { jsx: { runtime: 'automatic', importSource: '@orieljs/framework', development: false } },
  // Bun loads .env before the tests start, so the testing values are set here to win over it.
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    env: { ...TESTING_ENVIRONMENT, ...server },
    fileParallelism: !url,
    // The framework imports the app's config, routes and models at runtime; running it through Vitest lets those
    // TypeScript files resolve the same way the app's own imports do.
    server: { deps: { inline: ['@orieljs/framework'] } },
  },
})
