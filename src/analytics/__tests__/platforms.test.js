/** @jest-environment node */
// Story 6.1, requirement 4: each platform has its own switch, and is on only when the
// switch is `true` and its ids are set; the security policy allows only the hosts of
// the ones that are on.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { platformWarnings, platforms } from '../platforms';
import { cspDirectives } from '@/lib/security/csp';

const ADS = { NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'true', NEXT_PUBLIC_GOOGLE_ADS_ID: 'AW-000000000', NEXT_PUBLIC_GOOGLE_ADS_LABEL: 'TestLabel' };
const GA = { NEXT_PUBLIC_GA_ENABLED: 'true', NEXT_PUBLIC_GA_MEASUREMENT_ID: 'G-TEST000000' };
const META = { NEXT_PUBLIC_META_PIXEL_ENABLED: 'true', NEXT_PUBLIC_META_PIXEL_ID: '000000000000000' };
const NAMES = Object.keys({ ...ADS, ...GA, ...META });
const OFF = { googleAds: null, googleAnalytics: null, metaPixel: null };

const saved = { ...process.env };
const use = (env) => { NAMES.forEach((n) => { delete process.env[n]; }); Object.assign(process.env, env); };
afterAll(() => { process.env = saved; });

describe('platforms()', () => {
  test.each([
    ['nothing set', {}, OFF],
    ['Google Ads', ADS, { ...OFF, googleAds: { id: 'AW-000000000', label: 'TestLabel' } }],
    ['Google Analytics', GA, { ...OFF, googleAnalytics: { id: 'G-TEST000000' } }],
    ['Meta', META, { ...OFF, metaPixel: { id: '000000000000000' } }],
    ['ids without their switches', Object.fromEntries(Object.entries({ ...ADS, ...GA, ...META }).filter(([n]) => !n.endsWith('_ENABLED'))), OFF],
    ['switches that are not exactly true', { ...ADS, ...GA, ...META, NEXT_PUBLIC_GOOGLE_ADS_ENABLED: '1', NEXT_PUBLIC_GA_ENABLED: 'yes', NEXT_PUBLIC_META_PIXEL_ENABLED: 'false' }, OFF],
    ['Ads without its label', { ...ADS, NEXT_PUBLIC_GOOGLE_ADS_LABEL: ' ' }, OFF],
    ['switches without ids', { NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'true', NEXT_PUBLIC_GA_ENABLED: 'true', NEXT_PUBLIC_META_PIXEL_ENABLED: 'true' }, OFF],
  ])('%s', (_, env, expected) => { use(env); expect(platforms()).toEqual(expected); });

  test('a switch that is on with an id missing says so; anything else says nothing', () => {
    use({ NEXT_PUBLIC_GOOGLE_ADS_ENABLED: 'true', ...META, NEXT_PUBLIC_GA_ENABLED: 'true' });
    expect(platformWarnings()).toEqual([
      'Google Ads is switched on but NEXT_PUBLIC_GOOGLE_ADS_ID and NEXT_PUBLIC_GOOGLE_ADS_LABEL are not set, so it stays off.',
      'Google Analytics is switched on but NEXT_PUBLIC_GA_MEASUREMENT_ID is not set, so it stays off.',
    ]);
    use({});
    expect(platformWarnings()).toEqual([]);
    use({ ...ADS, ...GA, ...META });
    expect(platformWarnings()).toEqual([]);
  });
});

/** Google's and Meta's hosts in a policy, whatever the directive. */
const vendorHosts = (directives) => [...new Set(directives.flatMap(([, sources]) => sources))]
  .filter((s) => /google(?!apis)|doubleclick|facebook/.test(s)).sort();

describe('the security policy', () => {
  test.each([
    ['none on', {}, []],
    ['Analytics only: no advertising host', GA, ['https://*.google-analytics.com', 'https://*.google.com', 'https://www.googletagmanager.com']],
    ['Meta only: no Google host', META, ['https://connect.facebook.net', 'https://www.facebook.com']],
    ['Ads only: no Meta or Analytics host', ADS, [
      'https://ad.doubleclick.net', 'https://googleads.g.doubleclick.net', 'https://pagead2.googlesyndication.com',
      'https://www.google.co.in', 'https://www.google.com', 'https://www.googleadservices.com', 'https://www.googletagmanager.com',
    ]],
  ])('%s', (_, env, hosts) => {
    use(env);
    expect(vendorHosts(cspDirectives({ platforms: platforms() }))).toEqual(hosts);
  });

  // next.config.mjs itself, as Node loads it for a build.
  const root = path.resolve(__dirname, '../../..');
  const built = (env) => JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e',
    "const said = []; console.warn = (l) => said.push(l); const m = await import('./next.config.mjs'); const c = m.default('phase-production-build'); const h = await c.headers(); console.log(JSON.stringify({ said, csp: h.find((x) => x.source === '/:path*').headers.find((x) => x.key === 'Content-Security-Policy-Report-Only').value }));"], {
    cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH, NODE_ENV: 'production', NEXT_PUBLIC_API_URL: 'https://api.koott.test/api', ...env },
  }));

  test('a build with no ids: no Google or Meta host, no warning', () => {
    const { said, csp } = built({});
    expect(csp).not.toMatch(/googletagmanager|google-analytics|googleadservices|doubleclick|facebook/);
    expect(csp).toMatch(/checkout\.razorpay\.com/);
    expect(said).toEqual([]);
  });

  test('a build with Meta on and Ads missing its label: Meta\'s hosts only, and a warning', () => {
    const { said, csp } = built({ ...META, ...ADS, NEXT_PUBLIC_GOOGLE_ADS_LABEL: '' });
    expect(csp).toMatch(/script-src [^;]*connect\.facebook\.net/);
    expect(csp).not.toMatch(/googletagmanager|googleadservices/);
    expect(said).toEqual(['[analytics] Google Ads is switched on but NEXT_PUBLIC_GOOGLE_ADS_LABEL is not set, so it stays off.']);
  });
});
