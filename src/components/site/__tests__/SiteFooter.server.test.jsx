/**
 * Story 2.2, requirements 1 and 3: the server footer reads `site_footer` through
 * lib/api (300 s, the `pages` tag, 3 s limit, no cookie, no Authorization),
 * merges it over today's footer, and draws today's footer exactly when nothing is
 * stored, on an error, a body of the wrong shape or no answer within 3 seconds,
 * with one warn at most.
 */
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFAULT_FOOTER } from '@/data/footerConfig';
import { getLogger } from '@/lib/observability/server';
import { DEFAULT_CONTENT } from '../SiteFooter/footerContent';
import { FOOTER_TIMEOUT_MS, SiteFooter, readFooterContent } from '../SiteFooter/SiteFooter';

jest.mock('../../../lib/observability/server', () => {
  const logger = { warn: jest.fn(), error: jest.fn(), info: jest.fn() };
  return { getLogger: () => logger };
});

const FOOTER_DEFAULT = fs.readFileSync(path.join(__dirname, '__fixtures__/siteFooter-default.html'), 'utf8').trimEnd();
const warn = getLogger().warn;

const answer = (status, body) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const stored = (data) => answer(200, { success: true, message: 'OK', data: { key: 'site_footer', data } });

let realFetch;
beforeEach(() => {
  realFetch = global.fetch;
  warn.mockClear();
});
afterEach(() => {
  global.fetch = realFetch;
});

const html = async () => renderToStaticMarkup(await SiteFooter({}));

describe('the read (requirement 1)', () => {
  test('GET /site-config/site_footer, cached 300 s under `pages`, with a 3 s limit, no cookie and no Authorization', async () => {
    global.fetch = jest.fn(() => stored(null));
    await readFooterContent();
    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, init] = global.fetch.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/site-config\/site_footer$/);
    expect(init.next).toEqual({ revalidate: 300, tags: ['pages'] });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.credentials).toBeUndefined();
    const headers = Object.keys(init.headers || {}).map((h) => h.toLowerCase());
    expect(headers).not.toContain('authorization');
    expect(headers).not.toContain('cookie');
    expect(FOOTER_TIMEOUT_MS).toBe(3000);
  });

  test('a stored footer is merged over today\'s and drawn in its places', async () => {
    global.fetch = jest.fn(() => stored({ copyright: '© Koott Care 2027', join: { label: 'Work with us', href: '/jobs?from=join' } }));
    const out = await html();
    expect(out.replace(/<[^>]+>/g, '')).toContain('© Koott Care 2027');
    expect(out).toContain('href="/jobs?from=join">Work with us</a>');
    expect(out).toContain('Clinical psychologists'); // the rest is today's
    expect(warn).not.toHaveBeenCalled();
  });

  test('the server footer has no JSON-LD and no h1, and is a <footer>', async () => {
    global.fetch = jest.fn(() => stored(null));
    const out = await html();
    expect(out).toMatch(/^<footer /); // its images load lazily: no preload links
    expect(out).not.toMatch(/<h1|application\/ld\+json/);
  });
});

describe('nothing stored, an error or a slow answer: today\'s footer (requirement 3)', () => {
  test('data: null (the mock default): 2.1\'s footer, no warn', async () => {
    global.fetch = jest.fn(() => stored(null));
    expect(await html()).toBe(FOOTER_DEFAULT);
    expect(warn).not.toHaveBeenCalled();
  });

  test.each([
    ['a 500', () => answer(500, { success: false, message: 'Failed to load configuration' })],
    ['a 404', () => answer(404, { success: false })],
    ['a body that is not JSON', () => Promise.resolve(new Response('<html>', { status: 200 }))],
    ['a body with no data', () => answer(200, { success: true })],
    ['data that is a string', () => answer(200, { success: true, data: 'site_footer' })],
    ['stored data that is a list', () => stored([1, 2, 3])],
    ['stored data that is a string', () => stored('footer')],
    ['the network down', () => Promise.reject(new TypeError('fetch failed'))],
  ])('%s: 2.1\'s footer and one warn', async (_, respond) => {
    global.fetch = jest.fn(respond);
    expect(await html()).toBe(FOOTER_DEFAULT);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls[0])).not.toMatch(/care@|8606|Bearer/);
  });

  test('the seed (DEFAULT_FOOTER as stored): 2.1\'s footer, no warn', async () => {
    global.fetch = jest.fn(() => stored(JSON.parse(JSON.stringify(DEFAULT_FOOTER))));
    expect(await html()).toBe(FOOTER_DEFAULT);
    expect(warn).not.toHaveBeenCalled();
  });

  test('no answer within 3 seconds: today\'s footer, one warn', async () => {
    global.fetch = jest.fn((url, init) => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason));
    }));
    const started = Date.now();
    expect(await readFooterContent()).toBe(DEFAULT_CONTENT);
    const took = Date.now() - started;
    expect(took).toBeGreaterThanOrEqual(2900);
    expect(took).toBeLessThan(4500);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatchObject({ reason: 'timeout' });
  }, 10_000);
});
