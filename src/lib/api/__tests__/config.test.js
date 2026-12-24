// lib/api/config is the one reader of NEXT_PUBLIC_API_URL / API_INTERNAL_URL
// (AD-7, story 1.2): no fallback, a message naming the setting when it is missing.
import {
  MISSING_API_URL, apiBase, apiOrigin, assertApiConfig, internalApiBase, publicApiBase,
} from '@/lib/api/config';

const ENV = { ...process.env };
afterEach(() => { process.env = { ...ENV }; });

describe('lib/api/config', () => {
  it('throws, naming NEXT_PUBLIC_API_URL, when it is missing or blank', () => {
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(() => publicApiBase()).toThrow(/NEXT_PUBLIC_API_URL is not set/);
    expect(() => assertApiConfig()).toThrow(MISSING_API_URL);
    process.env.NEXT_PUBLIC_API_URL = '   ';
    expect(() => apiBase()).toThrow(/NEXT_PUBLIC_API_URL/);
  });

  it('has no fallback address', () => {
    delete process.env.NEXT_PUBLIC_API_URL;
    expect(() => apiOrigin()).toThrow();
    expect(() => apiBase()).toThrow();
  });

  it('gives the base without a trailing slash, and the host without /api', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.koott.test/api/';
    expect(publicApiBase()).toBe('https://api.koott.test/api');
    expect(apiOrigin()).toBe('https://api.koott.test');
  });

  it('uses API_INTERNAL_URL for server calls, but not during next build', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.koott.test/api';
    expect(apiBase()).toBe('https://api.koott.test/api');
    process.env.API_INTERNAL_URL = 'http://127.0.0.1:5001/api/';
    expect(internalApiBase()).toBe('http://127.0.0.1:5001/api');
    expect(apiBase()).toBe('http://127.0.0.1:5001/api');
    process.env.NEXT_PHASE = 'phase-production-build';
    expect(apiBase()).toBe('https://api.koott.test/api');
  });
});

describe('next.config.mjs', () => {
  // next.config.mjs is ESM and imports config.ts natively; Node runs it here.
  const { execFileSync } = require('node:child_process');
  const path = require('node:path');
  const root = path.resolve(__dirname, '../../../..');
  const run = (env, code) => execFileSync(process.execPath, ['--input-type=module', '-e', code], {
    cwd: root, env: { PATH: process.env.PATH, ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });

  it('stops a build or a server start without NEXT_PUBLIC_API_URL', () => {
    for (const phase of ['phase-production-build', 'phase-production-server', 'phase-development-server']) {
      expect(() => run({}, `const m = await import('./next.config.mjs'); m.default('${phase}');`))
        .toThrow(/NEXT_PUBLIC_API_URL is not set/);
    }
  });

  const configOf = (env) => JSON.parse(run(
    { NEXT_PUBLIC_API_URL: 'https://api.koott.test/api', API_INTERNAL_URL: 'http://api.internal.test:5001/api', ...env },
    `const m = await import('./next.config.mjs'); const c = m.default('phase-production-build');
     console.log(JSON.stringify({ rewrites: await c.rewrites(), output: c.output, cacheHandler: c.cacheHandler, memory: c.cacheMaxMemorySize, flush: c.experimental?.isrFlushToDisk, distDir: c.distDir, images: c.images.remotePatterns }));`,
  ));

  // Story 1.3: a rewrite's target is written into the build, so an image would keep calling
  // the API of the place it was built in. /api/images is a route (lib/api/images) instead.
  it('no rewrite points at koott-b', () => {
    const { rewrites } = configOf({});
    expect(rewrites.map((r) => r.source)).toEqual(['/posthog/:path*']);
    expect(JSON.stringify(rewrites)).not.toMatch(/koott\.test|internal\.test/);
  });

  it('a standalone build only when NEXT_OUTPUT asks for it (the container image), and it keeps refreshed pages in memory', () => {
    for (const key of ['output', 'memory']) expect(configOf({})).not.toHaveProperty(key);
    // Every build keeps a page without its visitor's address (lib/cleanPages); only the image never writes one to disk.
    expect(configOf({})).toMatchObject({ cacheHandler: path.join(root, 'src/lib/cleanPages.js') });
    expect(configOf({ NEXT_DIST_DIR: '.next-x' })).toMatchObject({ distDir: '.next-x' });
    expect(configOf({ NEXT_DIST_DIR: '.next-x' })).not.toHaveProperty('output');
    expect(configOf({ NEXT_OUTPUT: 'standalone' })).toMatchObject({
      output: 'standalone', cacheHandler: path.join(root, 'src/lib/pagesInMemory.js'),
    });
    // Next's own 50 MB, never raised: at 256 MB a run of unknown addresses, each kept as a
    // 404 page, ended the container.
    expect(configOf({ NEXT_OUTPUT: 'standalone' })).not.toHaveProperty('memory');
    // This one switches off the kept pictures too.
    expect(configOf({ NEXT_OUTPUT: 'standalone' })).not.toHaveProperty('flush');
  });

  it('next/image fetches YouTube\'s stills, so the visitor\'s browser need not (story 6.2)', () => {
    expect(configOf({}).images).toContainEqual({ protocol: 'https', hostname: 'i.ytimg.com' });
  });

  it('next/image fetches from no Supabase project', () => {
    expect(configOf({}).images.map((p) => p.hostname).filter((h) => /supabase/.test(h))).toEqual([]);
  });
});
