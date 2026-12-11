// lib/api/config is the one reader of NEXT_PUBLIC_API_URL / API_INTERNAL_URL
// (AD-7, story 1.2): no fallback, a message naming the setting when it is missing.
import {
  MISSING_API_URL, apiBase, apiOrigin, assertApiConfig, imagesRewriteDestination, internalApiBase, publicApiBase,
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
    expect(() => imagesRewriteDestination()).toThrow();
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

  it('points the /api/images rewrite at the internal base when set, else the public one', () => {
    process.env.NEXT_PUBLIC_API_URL = 'https://api.koott.test/api';
    expect(imagesRewriteDestination()).toBe('https://api.koott.test/api/images/:path*');
    process.env.API_INTERNAL_URL = 'http://127.0.0.1:5001/api';
    expect(imagesRewriteDestination()).toBe('http://127.0.0.1:5001/api/images/:path*');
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

  it('takes the /api/images target from lib/api/config', () => {
    const out = run(
      { NEXT_PUBLIC_API_URL: 'https://api.koott.test/api' },
      "const m = await import('./next.config.mjs'); const r = await m.default('phase-production-build').rewrites(); console.log(JSON.stringify(r[0]));",
    );
    expect(JSON.parse(out)).toEqual({ source: '/api/images/:path*', destination: 'https://api.koott.test/api/images/:path*' });
  });
});
