// The phone LCP baseline (story 13.1, requirement 8): Home, the therapist listing
// and booking at 390px wide, measured on a production build with the fixed-data
// mock backend. Writes e2e/perf/lcp-baseline.json, which is committed: story 14.1
// compares against it.
//
//   npm run perf:lcp
//
// A lab number on localhost, not field data: the server is on the same machine and
// the mock answers at once. It is for comparing one build with another on the same
// machine, not for quoting as what visitors get. See e2e/perf/lcp.perf.mjs.
import { defineConfig } from '@playwright/test';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';

const PORT = 3400;

export default defineConfig({
  testDir: './e2e/perf',
  testMatch: '**/*.perf.mjs',
  outputDir: './test-results/perf',
  // One page load at a time, so runs don't compete for the CPU.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  reporter: [['list']],
  use: {
    baseURL: appOrigin(PORT),
    browserName: 'chromium',
    timezoneId: TIME_ZONE,
    locale: 'en-IN',
    colorScheme: 'light',
  },
  webServer: mockedProductionServers({ port: PORT, distDir: '.next-perf' }),
});
