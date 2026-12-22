// The old-address guard (story U1, "Every old address still answers"; user rule
// 18 Dec): every address that worked before (koott-frontend's routes, the pages
// koott-f removed, koott.in's live URLs; e2e/old-addresses/addresses.json) answers
// on a production build: 200, or exactly one 308 to its recorded target, which
// answers 200 itself.
//
//   npm run urls:guard
//   (under the e2e lock: lockf -t 7200 /Users/harikrishnan/Documents/code/Koott/.koott-f-e2e.lock npm run urls:guard)
//
//   URLS_GUARD_BASE_URL=http://localhost:3800 npm run urls:guard
//   (a server that is already running, the container for one, whose API_INTERNAL_URL is the
//   mock backend started here; nothing is built)
//
// No network, backend or secrets: Playwright starts the mock backend with the SEO
// check's recorded koott.in content (posts, categories, members, jobs, events,
// therapists; 127.0.0.1:5999) and a production build served on :3600 (built into
// .next-old-addresses). Staff addresses are asked with a superadmin's session
// cookie (every portal opens to it). The static half (next.config's table, the
// src/app files) is src/__tests__/oldAddresses.test.js, in Jest.
import { defineConfig } from '@playwright/test';
import { appOrigin, mockedProductionServers } from './e2e/support/mock/webServers.mjs';

const PORT = 3600;
const running = process.env.URLS_GUARD_BASE_URL;
const servers = mockedProductionServers({ port: PORT, distDir: '.next-old-addresses', mockMode: 'seo' });

export default defineConfig({
  testDir: './e2e/old-addresses',
  testMatch: '**/*.guard.mjs',
  outputDir: './test-results/old-addresses',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/old-addresses' }]],
  use: { baseURL: running || appOrigin(PORT) },
  webServer: running ? servers.slice(0, 1) : servers,
});
