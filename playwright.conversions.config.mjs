// Ad conversions in the browser (story 6.1): a paid booking counts once on Google Ads
// and Google Analytics, nothing about health leaves, and nothing at all without consent.
//
//   npm run conversions
//   (under the e2e lock: lockf -t 7200 /Users/harikrishnan/Documents/code/Koott/.koott-f-e2e.lock npm run conversions)
//
// A production build with all three platforms switched on and made-up ids, served on
// :3700 (built into .next-conversions), with the journeys' mock backend and Razorpay
// stub. Nothing can reach Google or Meta: every outside host is answered or refused in
// the browser (e2e/conversions/vendor-stubs.mjs, mock/browser.mjs), and Chromium itself
// starts with rules that resolve no name but localhost, so a request that slipped past
// would find no address.
//
// Story 5.1's check of the public assessments is here too, for the same build: PostHog on
// with a made-up key, and indexing on. The Next server's /posthog rewrite is led to a
// stand-in on this machine (e2e/conversions/posthog-to-localhost.mjs), never to PostHog.
import { pathToFileURL } from 'node:url';
import { defineConfig } from '@playwright/test';
import { STUB_PORT } from './e2e/conversions/posthog-to-localhost.mjs';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';
import { E2E_REVALIDATE_SECRET } from './e2e/support/mock/env.mjs';

const PORT = 3700;

export default defineConfig({
  testDir: './e2e/conversions',
  testMatch: '**/*.conversions.mjs',
  outputDir: './test-results/conversions',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/conversions' }]],
  use: {
    baseURL: appOrigin(PORT),
    browserName: 'chromium',
    viewport: { width: 390, height: 844 },
    timezoneId: TIME_ZONE,
    locale: 'en-IN',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] },
  },
  webServer: [{
    command: 'node e2e/conversions/posthog-stub.mjs',
    url: `http://127.0.0.1:${STUB_PORT}/__log`,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
  }, ...mockedProductionServers({
    port: PORT,
    distDir: '.next-conversions',
    env: {
      NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'true',
      NEXT_PUBLIC_GOOGLE_ADS_ID: 'AW-000000000',
      NEXT_PUBLIC_GOOGLE_ADS_LABEL: 'TestLabel',
      NEXT_PUBLIC_GA_ENABLED: 'true',
      NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-TEST000000',
      NEXT_PUBLIC_META_PIXEL_ENABLED: 'true',
      NEXT_PUBLIC_META_PIXEL_ID: '000000000000000',
      NEXT_PUBLIC_POSTHOG_KEY: 'phc_e2e_made_up_key',
      NEXT_PUBLIC_ALLOW_INDEXING: 'true',
      NODE_OPTIONS: `--import=${pathToFileURL('e2e/conversions/posthog-to-localhost.mjs')}`,
      REVALIDATE_SECRET: E2E_REVALIDATE_SECRET,
    },
  })],
});
