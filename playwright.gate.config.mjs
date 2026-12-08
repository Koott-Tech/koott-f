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
import { MOCK_ORIGIN } from './e2e/support/mock/api.mjs';
import { mockAppEnv } from './e2e/support/mock/env.mjs';
import { TIME_ZONE } from './e2e/support/mock/clock.mjs';

const PORT = 3200;
const GATE_APP = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './e2e/gate',
  testMatch: '**/*.gate.mjs',
  outputDir: './test-results/gate',
  snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{arg}{ext}',
  fullyParallel: true,
  workers: 4,
  retries: 0,
  timeout: 90_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/gate' }]],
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
  },
  webServer: [
    {
      command: 'node e2e/support/mock/server.mjs',
      url: `${MOCK_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `node e2e/gate/serve.mjs ${PORT}`,
      url: GATE_APP,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { ...mockAppEnv({ appOrigin: GATE_APP }), NEXT_DIST_DIR: '.next-gate' },
    },
  ],
});
