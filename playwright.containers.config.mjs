// The journeys on the whole site in containers (story 1.3): the real koott-b, Postgres and
// PostgREST, the images AWS will run, and stand-ins only for Razorpay and Google.
//
//   npm run stack -- start        first; it starts nothing itself
//   npm run containers
//
// At 390 and at 1280, on the real clock: the free hours are made for the next three weeks
// (deploy/local-stack/sample.cjs). Can be run again on the same data. A critical axe violation
// that is not a logged exception fails it, and so does a console error. Chromium resolves no name
// but localhost, so a request to anybody else would find no address.
//
// koott-b sends ten codes to one address in 15 minutes and a run asks for four, so a third run in
// that time is refused ("Too many requests"): `npm run stack -- stop` and `start` begin again.
import fs from 'node:fs';
import { defineConfig } from '@playwright/test';
import { readSettings } from './deploy/local-stack/settings.mjs';

const SETTINGS = new URL('./deploy/local-stack/.env', import.meta.url);
if (!fs.existsSync(SETTINGS)) throw new Error('The stack is not there. Start it: npm run stack -- start');
const { SITE_PORT } = readSettings(fs.readFileSync(SETTINGS, 'utf8'));
process.env.AXE_BLOCK = '1'; // e2e/journeys/support/axe.mjs

const at = (width, height) => ({ name: String(width), use: { viewport: { width, height } } });

export default defineConfig({
  testDir: './e2e/containers',
  testMatch: '**/*.containers.mjs',
  outputDir: './test-results/containers',
  // Clears the axe scans of the last run and writes test-results/journeys/axe/report.md.
  globalSetup: './e2e/journeys/support/axe-report.mjs',
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${SITE_PORT}`,
    browserName: 'chromium',
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'] },
  },
  projects: [at(390, 844), at(1280, 900)],
});
