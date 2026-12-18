// The four client journeys (story 13.1, requirement 4), with an axe scan of every
// public and client screen they visit (requirement 6).
//
//   npm run journeys                 run them; the axe report is written to
//                                    test-results/journeys/axe/report.{json,md}
//   AXE_BLOCK=1 npm run journeys     also fail a journey on a critical axe violation
//                                    that is not a logged exception (story 13.2)
//
// No network, backend or secrets: Playwright starts the fixed-data mock backend
// and a production build of the app on :3300 (built into .next-journeys), as the
// screenshot gate does (e2e/support/mock/webServers.mjs). The browser's calls are
// answered by the same route table through page.route, where each journey's
// mock state changes as it goes (sign in, pay, cancel, reschedule). Razorpay's
// checkout.js is answered by a test-mode stub (e2e/journeys/razorpay-stub.mjs).
//
// Specs are *.journey.mjs so `npm run e2e` (testDir ./e2e, *.spec.*) leaves them alone.
import { defineConfig } from '@playwright/test';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';
import { supabaseJourneyEnv } from './e2e/support/mock/supabase.mjs';
import { E2E_CONTACT_RELAY_SECRET, E2E_REVALIDATE_SECRET } from './e2e/support/mock/env.mjs';

const PORT = 3300;

export default defineConfig({
  testDir: './e2e/journeys',
  testMatch: '**/*.journey.mjs',
  outputDir: './test-results/journeys/artifacts',
  // Clears the axe scans of the last run, and writes the report once all journeys end.
  globalSetup: './e2e/journeys/support/axe-report.mjs',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // results.json: the passed/total count for the CI step summary (scripts/ci/summary.mjs).
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/journeys' }], ['json', { outputFile: 'test-results/journeys/results.json' }]],
  use: {
    baseURL: appOrigin(PORT),
    browserName: 'chromium',
    // A phone: the journeys are the ones EXPERIENCE.md's key flows walk on a phone.
    viewport: { width: 390, height: 844 },
    timezoneId: TIME_ZONE,
    locale: 'en-IN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Google sign-in (story 10.1): Supabase's OAuth step points at the mock
  // (mock/supabase.mjs), and the /dev pages are on for its test page. The gate
  // and SEO builds keep both off. The revalidate hook is on with a test value, so
  // the footer journey can expire the `pages` tag (story 2.2). The form relays send a
  // test relay secret, so the form journeys can check the headers (story 12.2).
  webServer: mockedProductionServers({
    port: PORT,
    distDir: '.next-journeys',
    env: {
      ...supabaseJourneyEnv(),
      NEXT_PUBLIC_ENABLE_DEV_PAGES: 'true',
      REVALIDATE_SECRET: E2E_REVALIDATE_SECRET,
      CONTACT_RELAY_SECRET: E2E_CONTACT_RELAY_SECRET,
    },
  }),
});
