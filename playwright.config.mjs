// Playwright end-to-end tests (admin redesign S3.1 part B). Run: npm run e2e
//
// They need no backend and no sign-in: Playwright starts its own `next dev`
// on port 3100 (so it doesn't clash with a dev server on :3000), building
// into .next-e2e (a separate output folder, so it doesn't share .next's dev
// lock). The app is pointed at a backend address nothing listens on, and
// each test answers those requests itself with page.route (see
// e2e/support/mockBackend.mjs). Sign-in is signIn(): the koott_session
// cookie and the stored profile, as a login leaves them.
//
// The Next server itself asks koott-b who a staff page's session belongs to
// (src/proxy.js, story 10.3), which page.route can't see: the fixed-data mock
// backend (e2e/support/mock/server.mjs) answers it on 127.0.0.1:5999, from the
// cookie signIn() set. The browser's calls stay with each test's page.route.
import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
export const MOCK_API = 'http://127.0.0.1:5999/api';

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    viewport: { width: 1280, height: 860 },
    timezoneId: 'Asia/Kolkata',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 860 } } }],
  webServer: [{
    command: 'node e2e/support/mock/server.mjs',
    url: 'http://127.0.0.1:5999/health',
    reuseExistingServer: false,
    timeout: 30_000,
    stdout: 'ignore',
    stderr: 'pipe',
  }, {
    command: `npx next dev --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 240_000,
    stdout: 'ignore',
    stderr: 'pipe',
    env: {
      NEXT_DIST_DIR: '.next-e2e',
      NEXT_PUBLIC_API_URL: MOCK_API,
      API_INTERNAL_URL: MOCK_API,
      NEXT_TELEMETRY_DISABLED: '1',
    },
  }],
});
