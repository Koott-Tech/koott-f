// One build that serves two addresses (story 8.1): www.koott.localhost and mykoott.localhost
// stand in for www.koott.in and mykoott.com, each with its own API address.
//
//   npm run two-addresses
//   (under the e2e lock: lockf -t 7200 /Users/harikrishnan/Documents/code/Koott/.koott-f-e2e.lock npm run two-addresses)
//
// A production build on :3950 (built into .next-two-addresses) with the mock backend in SEO
// mode, which has a record for every old address. addresses.*: who answers what, asked by Host.
// tasks.*: the five tasks of criterion 9, on each address, on a phone and on a computer.
import { defineConfig } from '@playwright/test';
import { MAIN, PORT, PORTAL, SITE_ADDRESSES, SITE_CALL_SECRET } from './e2e/two-addresses/sites.mjs';
import { mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';

const WIDTHS = { 390: { width: 390, height: 844 }, 1280: { width: 1280, height: 900 } };

export default defineConfig({
  testDir: './e2e/two-addresses',
  outputDir: './test-results/two-addresses',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/two-addresses' }]],
  use: {
    browserName: 'chromium',
    timezoneId: TIME_ZONE,
    locale: 'en-IN',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'addresses', testMatch: 'addresses.two-addresses.mjs', use: { baseURL: PORTAL.site, viewport: WIDTHS[1280] } },
    ...[MAIN, PORTAL].flatMap((s) => Object.entries(WIDTHS).map(([width, viewport]) => ({
      name: `${s.role}-${width}`,
      testMatch: 'tasks.two-addresses.mjs',
      // Of the journeys tasks.* brings in, only those that are one of the five tasks. The payouts
      // journey sets its own width, so each project takes the one of its own; the
      // blog editor's own journey is written for a computer.
      grep: new RegExp(`Task: |reschedule a session|payouts at ${width}:${width === '1280' ? '|Marketing: a new post and an edit' : ''}`),
      use: { baseURL: s.site, viewport },
    }))),
  ],
  webServer: mockedProductionServers({
    port: PORT,
    distDir: '.next-two-addresses',
    mockMode: 'seo',
    env: {
      SITE_ADDRESSES,
      SITE_CALL_SECRET,
      NEXT_PUBLIC_API_URL: `${MAIN.api}/api`,
      NEXT_PUBLIC_APP_URL: MAIN.site,
      NEXT_PUBLIC_SITE_URL: MAIN.site,
      NEXT_PUBLIC_ALLOW_INDEXING: 'true',
    },
  }).map((server, i) => (i === 1 ? { ...server, url: `http://127.0.0.1:${PORT}/health` } : server)),
});
