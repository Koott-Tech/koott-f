/**
 * Story 6.1, requirement 3: About and FAQ read what staff published in the Pages
 * editor on the server (lib/pageContent: 300 s, the `pages` tag, 3 s, no cookie)
 * and fall back to the built-in copy on nothing stored, an error, a slow answer
 * or a body of the wrong shape; stored links pass lib/safeHref (2.2's rule);
 * FAQ falls back field by field and keeps today's words, its 24-hour answers
 * built from lib/policy (B3).
 */
import { FAQ } from '@/data/koottHomeContent';
import { FAQ_DEFAULTS, FAQ_WINDOW_ANSWERS, faqFromStored } from '@/data/faqContent';
import { getLogger } from '@/lib/observability/server';
import { PAGE_TIMEOUT_MS, readPageContent } from '@/lib/pageContent';
import { safeHref } from '@/lib/safeHref';

jest.mock('../observability/server', () => {
  const logger = { warn: jest.fn(), error: jest.fn(), info: jest.fn() };
  return { getLogger: () => logger };
});

const warn = getLogger().warn;
const answer = (status, body) => Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));
const stored = (data) => answer(200, { success: true, message: 'OK', data: { key: 'site_faq', data } });

let realFetch;
beforeEach(() => { realFetch = global.fetch; warn.mockClear(); });
afterEach(() => { global.fetch = realFetch; });

describe('readPageContent', () => {
  test('GET /site-config/<key>, cached 300 s under `pages`, with a 3 s limit, no cookie and no Authorization', async () => {
    global.fetch = jest.fn(() => stored({ intro: { title: 'X' } }));
    expect(await readPageContent('site_faq')).toEqual({ intro: { title: 'X' } });
    const [url, init] = global.fetch.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/site-config\/site_faq$/);
    expect(init.next).toEqual({ revalidate: 300, tags: ['pages'] });
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.credentials).toBeUndefined();
    const headers = Object.keys(init.headers || {}).map((h) => h.toLowerCase());
    expect(headers).not.toContain('authorization');
    expect(headers).not.toContain('cookie');
    expect(PAGE_TIMEOUT_MS).toBe(3000);
    expect(warn).not.toHaveBeenCalled();
  });

  test('nothing stored: null, no warn', async () => {
    global.fetch = jest.fn(() => stored(null));
    expect(await readPageContent('site_about')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  test.each([
    ['an error answer', () => answer(500, { success: false }), 'unavailable'],
    ['no answer', () => Promise.reject(new TypeError('fetch failed')), 'unavailable'],
    ['a body of the wrong shape', () => answer(200, { success: true, data: 'x' }), 'shape'],
    ['a stored list', () => stored([1, 2]), 'shape'],
  ])('%s: null, one warn', async (_, reply, reason) => {
    global.fetch = jest.fn(reply);
    expect(await readPageContent('site_faq')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatchObject({ event: 'page_content_default', key: 'site_faq', reason });
  });

  test('no answer within 3 seconds: null, one warn', async () => {
    global.fetch = jest.fn((url, init) => new Promise((_, reject) => {
      init.signal.addEventListener('abort', () => reject(init.signal.reason));
    }));
    const started = Date.now();
    expect(await readPageContent('site_faq')).toBeNull();
    expect(Date.now() - started).toBeGreaterThanOrEqual(2900);
    expect(warn.mock.calls[0][0]).toMatchObject({ reason: 'timeout' });
  }, 10_000);
});

describe('safeHref (the footer\'s rule, shared)', () => {
  test.each([
    ['/jobs', { href: '/jobs', external: false }],
    ['/faq?x=1#y', { href: '/faq?x=1#y', external: false }],
    ['https://example.org/paper.pdf', { href: 'https://example.org/paper.pdf', external: true }],
    ['javascript:alert(1)', null],
    ['http://example.org', null],
    ['//evil.example', null],
    ['/\\evil.example', null],
    ['https://user:pw@example.org', null],
    ['data:text/html,x', null],
    ['', null],
    [42, null],
  ])('%p → %p', (raw, want) => {
    expect(safeHref(raw)).toEqual(want);
  });
});

describe('faqFromStored', () => {
  test('today\'s words: every Home FAQ question, the two 24-hour answers word for word', () => {
    const home = Object.values(FAQ.groups).flat();
    expect(FAQ_DEFAULTS.items).toEqual(home.map(({ q, a }) => ({ q, a })));
    expect(Object.keys(FAQ_WINDOW_ANSWERS)).toEqual(['Can I reschedule or cancel?', 'How do refunds work?']);
  });

  test('nothing stored: today\'s', () => {
    expect(faqFromStored(null)).toBe(FAQ_DEFAULTS);
    expect(faqFromStored('x')).toBe(FAQ_DEFAULTS);
  });

  test('field by field: a stored title alone keeps today\'s line and questions', () => {
    const got = faqFromStored({ intro: { title: 'Questions' } });
    expect(got.intro).toEqual({ title: 'Questions', lead: FAQ_DEFAULTS.intro.lead });
    expect(got.items).toBe(FAQ_DEFAULTS.items);
  });

  test('stored questions replace the list; rows missing a question or an answer are left out', () => {
    const got = faqFromStored({ items: [{ q: ' A? ', a: ' Yes. ' }, { q: 'B?', a: '' }, null, { a: 'orphan' }] });
    expect(got.items).toEqual([{ q: 'A?', a: 'Yes.' }]);
    expect(got.intro).toEqual(FAQ_DEFAULTS.intro);
  });

  test('a stored list with no usable row keeps today\'s', () => {
    expect(faqFromStored({ items: [{ q: '', a: '' }] }).items).toBe(FAQ_DEFAULTS.items);
    expect(faqFromStored({ items: [] }).items).toBe(FAQ_DEFAULTS.items);
  });
});
