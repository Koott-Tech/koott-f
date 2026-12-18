// Playwright's webServer list for a suite that runs against a production build
// of the app and the fixed-data mock backend (no network, backend or secrets):
//
//   1. the mock backend over HTTP (server.mjs, 127.0.0.1:5999), for the Next
//      server's own fetches (server components, ISR, `next build` prerendering);
//   2. `next build` into its own folder, then `next start` on `port`
//      (e2e/gate/serve.mjs, which puts tsconfig.json and AGENTS.md back after
//      the build).
//
// Used by the screenshot gate, the client journeys and the LCP baseline. Each
// suite builds into its own folder and port, so one can run while another does.

import { MOCK_ORIGIN } from './api.mjs';
import { mockAppEnv } from './env.mjs';

/** The app's origin for a port. */
export const appOrigin = (port) => `http://localhost:${port}`;

/**
 * @param {{ port: number, distDir: string, env?: Record<string, string>, mockMode?: string }} o
 *   distDir: e.g. '.next-gate' (gitignored); env: extra build settings for this suite
 *   only; mockMode: the mock's data set ('seo': the SEO check's recorded koott.in
 *   content too, for the old-address guard; default: the fixed fixtures)
 */
export function mockedProductionServers({ port, distDir, env = {}, mockMode }) {
  const origin = appOrigin(port);
  return [
    {
      command: `node e2e/support/mock/server.mjs${mockMode ? ` --mode ${mockMode}` : ''}`,
      url: `${MOCK_ORIGIN}/health`,
      reuseExistingServer: false,
      timeout: 30_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `node e2e/gate/serve.mjs ${port}`,
      url: origin,
      reuseExistingServer: false,
      timeout: 600_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: { ...mockAppEnv({ appOrigin: origin }), ...env, NEXT_DIST_DIR: distDir },
    },
  ];
}
