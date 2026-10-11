import { defineConfig, devices } from '@playwright/test'
import { baseURL, env, port, runtime } from './tests/Browser/env'

/**
 * The browser tests (`npm run test:browser`): a fresh, seeded SQLite database, then `oriel serve` on Node, or on Bun
 * with BROWSER_RUNTIME=bun. Build the assets first (`npm run build`).
 */
export default defineConfig({
  testDir: 'tests/Browser',
  testMatch: '*.spec.ts',
  // The stories share one database, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `node oriel migrate:fresh --seed --force && node oriel storage:link && ${runtime} oriel serve --port=${port}`,
    url: `${baseURL}/up`,
    env,
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
