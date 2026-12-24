// Nobody's query ends up in a page Next keeps for everybody (src/lib/cleanPages.js).
//
//   npm run kept-pages
//   (under the e2e lock: lockf -t 7200 /Users/harikrishnan/Documents/code/Koott/.koott-f-e2e.lock npm run kept-pages)
//
// Its own production build on :3900 (built into .next-kept-pages) with the mock backend. The
// server starts with every built page older than its `revalidate` (E2E_AGE_PAGES), so the first
// visitor of each page makes Next draw it anew. That happens once per page and start, so the
// files run in order, in one worker, and nothing is retried.
import { defineConfig } from '@playwright/test';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';

const PORT = 3900;

export default defineConfig({
  testDir: './e2e/kept-pages',
  testMatch: '**/*.kept-pages.mjs',
  outputDir: './test-results/kept-pages',
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/kept-pages' }]],
  use: {
    baseURL: appOrigin(PORT),
    browserName: 'chromium',
    viewport: { width: 390, height: 844 },
    timezoneId: TIME_ZONE,
    locale: 'en-IN',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: mockedProductionServers({ port: PORT, distDir: '.next-kept-pages', env: { E2E_AGE_PAGES: '1' } }),
});
