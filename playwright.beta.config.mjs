// The beta's test day as a program (N1 and N5 of beta-and-ads.md): the public, therapist, admin and
// finance journeys, and who may open a private file, against a site that already runs. It starts
// nothing itself.
//
//   BETA_URL=https://beta.koott.in SITE_PASSWORD=... DEMO_USERS_PASSWORD=... \
//   BETA_THERAPIST=... BETA_OTHER_THERAPIST=... npm run beta -- --headed
//
// e2e/beta/settings.mjs says what each variable is, and refuses every other address before anything is
// asked. One journey: npm run beta -- 1-booking. In this order: the later ones read what the earlier made.
// The bookings stay for steps 5 and 10 of the test day; what a journey only tries is put back.
//
// Nothing secret is written down: no trace, video, picture or report, and hide.mjs reads every line
// before it is printed or put into Playwright's note about a failure (test-results/beta). The browser finds the site and its API alone, and Razorpay on the beta, so a
// redirect to anywhere else ends in an error. Pictures of media.beta.koott.in therefore stay empty.
import { defineConfig } from '@playwright/test';
import { hideInFiles, hideOutput, hider } from './e2e/beta/hide.mjs';
import { readSettings, refuseRecording } from './e2e/beta/settings.mjs';

const hide = hider([process.env.SITE_PASSWORD, process.env.DEMO_USERS_PASSWORD].flatMap((s) => [s, s?.trim()]));
hideOutput(hide);
hideInFiles(hide);
refuseRecording();
const { local, site, api, sitePassword } = readSettings();
// Less of the failed page in error-context.md; what is left has passed through `hide`.
process.env.PLAYWRIGHT_NO_COPY_PROMPT = '1';

const reach = [...new Set([site, api].map((a) => new URL(a).hostname)), ...(local ? [] : ['*.razorpay.com'])];

export default defineConfig({
  testDir: './e2e/beta',
  testMatch: process.env.BETA_PROOF === '1' ? 'proof/*.leak.mjs' : '*.beta.mjs',
  outputDir: './test-results/beta',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 240_000,
  expect: { timeout: 20_000 },
  reporter: [['list']],
  use: {
    baseURL: site,
    browserName: 'chromium',
    viewport: { width: 1280, height: 900 },
    timezoneId: 'Asia/Kolkata',
    locale: 'en-IN',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    trace: 'off',
    video: 'off',
    screenshot: 'off',
    actionTimeout: 30_000,
    // To the site's own origin only; the API, Razorpay and the storage are never given it.
    ...(sitePassword && { httpCredentials: { username: 'test', password: sitePassword, origin: site } }),
    launchOptions: { args: [`--host-resolver-rules=MAP * ~NOTFOUND, ${reach.map((h) => `EXCLUDE ${h}`).join(', ')}`] },
  },
});
