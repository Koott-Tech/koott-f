// The EX-1 screenshot gate (story 13.1): the content area of each reference page
// at seven widths, compared pixel for pixel with the committed baseline.
//
//   npm run gate           compare with the baseline (fails on any changed pixel)
//   npm run gate:update    capture a new baseline (only for an intended change)
//
// No network, backend or secrets: Playwright starts the fixed-data mock backend
// (e2e/support/mock/server.mjs, 127.0.0.1:5999) and then a production build of
// the app served on :3200 (e2e/gate/serve.mjs, built into .next-gate). The
// browser's own calls are answered by the same fixtures through page.route; fonts
// come from @fontsource. See e2e/gate/reference-pages.gate.mjs.
//
// Baselines live in e2e/gate/__screenshots__/<platform>/: text rendering differs
// between macOS and Linux, so each platform keeps its own (darwin today; story
// 13.2 adds linux for CI).
import { defineConfig } from '@playwright/test';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';

const PORT = 3200;
const GATE_APP = appOrigin(PORT);

export default defineConfig({
  testDir: './e2e/gate',
  testMatch: '**/*.gate.mjs',
  outputDir: './test-results/gate',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  fullyParallel: true,
  // 2, not 4: at 4 under load (another session's build or tests) a ⋮ menu shot drew its
  // popover corner one shade off (17 px, My sessions @ 1400) even after it finished
  // opening, and linux's first Listing card did the same at 11 px; at 2 every run is
  // 0 px. Fewer workers, never tolerance (maxDiffPixels stays 0).
  workers: 2,
  retries: 0,
  timeout: 90_000,
  // results.json: the passed/total count for the CI step summary (scripts/ci/summary.mjs).
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/gate' }], ['json', { outputFile: 'test-results/gate/results.json' }]],
  expect: {
    timeout: 20_000,
    toHaveScreenshot: {
      maxDiffPixels: 0,
      threshold: 0,
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
    },
  },
  use: {
    baseURL: GATE_APP,
    browserName: 'chromium',
    timezoneId: TIME_ZONE,
    locale: 'en-IN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    deviceScaleFactor: 1,
    trace: 'retain-on-failure',
    // Chromium normally redraws only the changed part of a raster tile over what the tile
    // held before. The soft edges of a drop-shadow (the therapist card's play and View
    // Profile buttons) then land 1 or 2 levels apart by which parts were redrawn, and
    // when: 5 of 21 card captures varied in five repeats. Whole tiles only: 0 of 21.
    launchOptions: { args: ['--disable-partial-raster'] },
  },
  webServer: mockedProductionServers({ port: PORT, distDir: '.next-gate' }),
});
