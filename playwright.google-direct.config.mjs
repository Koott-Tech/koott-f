// Google sign-in without Supabase in between (story 4.1), in a build with
// NEXT_PUBLIC_GOOGLE_SIGN_IN=direct and no Supabase values.
//
//   npm run google-direct
//   (under the e2e lock: lockf -t 7200 /Users/harikrishnan/Documents/code/Koott/.koott-f-e2e.lock npm run google-direct)
//
// A production build on :3800 (built into .next-google-direct) with the journeys' mock
// backend. Google is a stand-in (e2e/google-direct/google-stand-in.mjs) that answers
// https://accounts.google.com inside the browser, so the site needs no exception for tests;
// Chromium resolves no name but localhost, so a request that slipped past would find no
// address. Every analytics platform is on with made-up ids, to see that none of them is
// told Google's answer; PostHog is led to a stand-in as in playwright.conversions.config.mjs.
import { pathToFileURL } from 'node:url';
import { defineConfig } from '@playwright/test';
import { STUB_PORT } from './e2e/conversions/posthog-to-localhost.mjs';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';

const PORT = 3800;

export default defineConfig({
  testDir: './e2e/google-direct',
  testMatch: '**/*.google-direct.mjs',
  outputDir: './test-results/google-direct',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/google-direct' }]],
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
    distDir: '.next-google-direct',
    env: {
      NEXT_PUBLIC_GOOGLE_SIGN_IN: 'direct',
      NEXT_PUBLIC_ENABLE_DEV_PAGES: 'true',
      NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'true',
      NEXT_PUBLIC_GOOGLE_ADS_ID: 'AW-000000000',
      NEXT_PUBLIC_GOOGLE_ADS_LABEL: 'TestLabel',
      NEXT_PUBLIC_GA_ENABLED: 'true',
      NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-TEST000000',
      NEXT_PUBLIC_META_PIXEL_ENABLED: 'true',
      NEXT_PUBLIC_META_PIXEL_ID: '000000000000000',
      NEXT_PUBLIC_POSTHOG_KEY: 'phc_e2e_made_up_key',
      NODE_OPTIONS: `--import=${pathToFileURL('e2e/conversions/posthog-to-localhost.mjs')}`,
    },
  })],
});
