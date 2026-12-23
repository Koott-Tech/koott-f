/** @jest-environment node */
// Story 8.2, criteria 1 to 3: the reading of the live koott.in, its report, and the accept
// step, against a stand-in live site and a stand-in new site on this machine. Nothing here
// may reach koott.in: a request to any other host fails the test.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { liveAccept } from '../../e2e/seo/live-accept.mjs';
import { liveCheck } from '../../e2e/seo/live-check.mjs';
import { LIST_FILES, listTexts, readLists } from '../../e2e/seo/live-lists.mjs';
import { planAccept, refuseRemoval } from '../../e2e/seo/live-report.mjs';
import { addressKey, createReader, kindOf, linksOf, readLiveSite } from '../../e2e/seo/live-site.mjs';
import { staticAnswers } from '../../e2e/seo/new-site.mjs';

const realFetch = global.fetch;
const sites = [];
let folder;

beforeEach(() => {
  folder = fs.mkdtempSync(path.join(os.tmpdir(), 'live-site-'));
  global.fetch = (url, o) => {
    if (new URL(url).hostname !== '127.0.0.1') throw new Error(`a test asked ${url}`);
    return realFetch(url, o);
  };
});
afterEach(async () => {
  global.fetch = realFetch;
  await Promise.all(sites.splice(0).map((s) => s.close()));
  fs.rmSync(folder, { recursive: true, force: true });
});

const html = ({ title = 'A page | Koott', description = 'Words.', links = [], h1 = 'A page', ld = 'WebPage' } = {}, self = '') => `<!doctype html><html><head>
<title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${self}"><meta name="robots" content="index">
<script type="application/ld+json">{"@type":"${ld}"}</script></head><body><h1>${h1}</h1>${links.map((l) => `<a class="x>y" href="${l}">go</a>`).join('')}</body></html>`;

/**
 * A site on this machine. `pages`: path → a page's fields, a redirect ({ to, status }), or a
 * function (nth request) → { status, headers, body }. Anything else is a 404. `sitemap`: paths.
 */
async function site({ pages, sitemap = [] }) {
  const asked = [];
  let now = 0;
  const s = { pages, asked, most: 0 };
  const server = http.createServer((req, res) => {
    asked.push(req.url);
    now += 1;
    s.most = Math.max(s.most, now);
    const send = (status, headers, body = '') => setTimeout(() => { now -= 1; res.writeHead(status, headers); res.end(body); }, 3);
    const xml = { 'content-type': 'application/xml' };
    const page = pages[req.url];
    if (typeof page === 'function') { const a = page(asked.filter((u) => u === req.url).length); return send(a.status, a.headers || { 'content-type': 'text/html' }, a.body); }
    if (page?.to) return send(page.status || 301, { location: page.to });
    if (page) return send(200, { 'content-type': 'text/html; charset=utf-8' }, html(page, `${s.origin}${req.url}`));
    if (req.url === '/sitemap.xml') return send(200, xml, `<sitemapindex><sitemap><loc>${s.origin}/pages-sitemap.xml</loc></sitemap></sitemapindex>`);
    if (req.url === '/pages-sitemap.xml') return send(200, xml, `<urlset>${sitemap.map((u) => `<url><loc>${s.origin}${u}</loc></url>`).join('')}</urlset>`);
    return send(404, { 'content-type': 'text/html' }, html({ title: 'Not found' }));
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  s.origin = `http://127.0.0.1:${server.address().port}`;
  s.close = () => new Promise((r) => { server.close(r); server.closeAllConnections(); });
  sites.push(s);
  return s;
}

const FAST = { waitMs: 1, pauseMs: 0 };
const read = (s, starts = {}, o = {}) => readLiveSite(createReader({ origin: s.origin, ...FAST, ...o }), { saved: [], old: [], hidden: [], ...starts });
const many = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`/p${i}`, {}]));
const refuse = () => ({ status: 429, body: 'slow down' });

/** The saved lists as files, holding what `s` serves now at `urls`. */
async function savedLists(s, urls, { old = [], hidden = [] } = {}) {
  const { pages } = await read(s, { saved: urls });
  const rows = pages.filter((p) => urls.some((u) => addressKey(u) === addressKey(p.url)));
  const files = Object.fromEntries(['urls', 'baseline', 'old', 'hidden'].map((k) => [k, path.join(folder, `${k}.json`)]));
  const text = listTexts({
    urls: rows.map(({ url, kind }) => ({ url, kind })), urlsMeta: { source: 'a stand-in', count: rows.length },
    baseline: rows.map(({ inSitemap: _s, linkedFrom: _l, ...entry }) => entry), baselineMeta: { captured: '2026-12-08', count: rows.length },
    old: [...rows.map((r) => ({ path: r.url, from: [`live-urls ${r.kind}`], expect: 200 })), ...old],
  });
  for (const k of ['urls', 'baseline', 'old']) fs.writeFileSync(files[k], text[k]);
  fs.writeFileSync(files.hidden, JSON.stringify({ pages: hidden }));
  return files;
}
const bytes = (files) => Object.values(files).map((f) => fs.readFileSync(f, 'utf8'));

// ---- criterion 1 --------------------------------------------------------------------

describe('one command finds every live address', () => {
  test('from the sitemap, the links on every page, the saved list, the old-address list and the hidden pages, each asked once', async () => {
    const dash = '/jobs/psychologist-%E2%80%94-part-time';
    const s = await site({
      sitemap: ['/', '/post/a', dash],
      pages: {
        '/': { links: ['/post/a?utm_source=home#top', '/linked/', 'https://wa.me/91', 'mailto:a@b.c'], ld: 'WebSite' },
        '/post/a': { links: ['/only-from-a-post', '/post/a'] },
        [dash]: {},
        '/linked': {},
        '/only-from-a-post': {},
        '/saved': {},
        '/old': { to: '/linked' },
        '/hidden': { to: 'https://pay.example.com/x', status: 302 },
      },
    });
    const { pages, sitemap } = await read(s, {
      saved: ['/saved', dash.toLowerCase().replace('%e2%80%94', '%E2%80%94')], old: ['/old', '/old?x=1', '/jobs/psychologist-—-part-time', '/never-live'], hidden: ['/hidden'],
    });
    expect(pages.map((p) => [p.url, p.kind, p.status])).toEqual([
      ['/', 'page', 200], ['/hidden', 'page', 302], [dash, 'job', 200], ['/linked', 'page', 200], ['/never-live', 'page', 404],
      ['/old', 'page', 200], ['/only-from-a-post', 'page', 200], ['/post/a', 'post', 200], ['/saved', 'page', 200],
    ]);
    expect(sitemap).toBe(3);
    const asked = s.asked.filter((u) => !/sitemap/.test(u));
    expect(asked).toHaveLength(new Set(asked).size);
    const at = (u) => pages.find((p) => p.url === u);
    expect(at('/')).toEqual({
      url: '/', kind: 'page', inSitemap: true, status: 200, chain: [], title: 'A page | Koott', description: 'Words.',
      canonical: `${s.origin}/`, robots: 'index', h1Count: 1, h1: ['A page'], ldTypes: ['WebSite'], linkedFrom: [],
    });
    expect(at('/old')).toMatchObject({ chain: ['301->/linked'], canonical: `${s.origin}/linked` });
    expect(at('/hidden')).toMatchObject({ chain: ['302->https://pay.example.com/x'], leaves: true }); // never asked
    expect(at('/only-from-a-post')).toMatchObject({ inSitemap: false, linkedFrom: ['/post/a'] });
  });

  test('files, services, cart and account addresses are left out, named by the rule; a saved one is still read', async () => {
    const s = await site({
      sitemap: ['/'],
      pages: {
        '/': { links: ['/guide.pdf', '/_files/ugd/x', '/cart-page', '/account/my-bookings', '/brochure', '/login'] },
        '/brochure': () => ({ status: 200, headers: { 'content-type': 'application/pdf' }, body: '%PDF' }),
        '/login': {},
      },
    });
    const { pages, leftOut } = await read(s, { saved: ['/login'], old: ['/api/payment/data'] });
    expect(pages.map((p) => p.url)).toEqual(['/', '/login']);
    expect(leftOut).toEqual({
      'files and pictures': ['/brochure', '/guide.pdf'], 'Wix and site services': ['/_files/ugd/x', '/api/payment/data'],
      'cart and checkout': ['/cart-page'], 'account pages': ['/account/my-bookings'],
    });
  });

  test('at most 4 reads at a time, and a second run gives the same result', async () => {
    const pages = many(40);
    pages['/p0'].links = Object.keys(pages);
    const s = await site({ sitemap: ['/p0', '/p7'], pages });
    const first = await read(s);
    expect(s.most).toBe(4);
    expect(first.pages).toHaveLength(40);
    expect(JSON.stringify(await read(s))).toBe(JSON.stringify(first));
  });

  test('a page that shows other therapists at each visit gives the same result every time', async () => {
    const people = Object.fromEntries(['a', 'b', 'c', 'd'].flatMap((p) => [[`/service-page/${p}`, {}], [`/booking-calendar/${p}`, {}]]));
    const s = await site({
      sitemap: ['/', '/service-page/a', '/service-page/b', '/service-page/c', '/service-page/d'],
      pages: { ...people, '/': (n) => ({ status: 200, body: html({ links: [`/booking-calendar/${'abcd'[n % 4]}`, `/service-page/${'abcd'[n % 4]}`] }) }) },
    });
    const first = await read(s);
    expect(first.pages.map((p) => p.url)).toEqual(['/', ...Object.keys(people)].sort());
    expect(await read(s)).toEqual(first);
  });

  test('a refusal is waited out and tried again', async () => {
    const s = await site({ sitemap: ['/', '/a'], pages: { '/': {}, '/a': (n) => (n < 3 ? refuse() : { status: 200, body: html({ title: 'Back' }) }) } });
    const started = Date.now();
    const { pages } = await read(s, {}, { waitMs: 40 });
    expect(pages.find((p) => p.url === '/a')).toMatchObject({ status: 200, title: 'Back' });
    expect(Date.now() - started).toBeGreaterThanOrEqual(110); // 40, then 80
  });

  test.each([
    ['429', refuse], ['403', () => ({ status: 403 })], ['503', () => ({ status: 503 })],
    ['a challenge', () => ({ status: 200, headers: { 'cf-mitigated': 'challenge' }, body: html() })],
    ['half a page', () => ({ status: 200, body: '<html><head><title>A' })],
    ['an empty 200', () => ({ status: 200, body: '' })],
    ['an empty 200 with no type', () => ({ status: 200, headers: {}, body: '' })],
    ['words with no type', () => ({ status: 200, headers: {}, body: html() })],
    ['a page with no title', () => ({ status: 200, body: '<html><head></head><body><div id="root"></div></body></html>' })],
  ])('1 page in 100 that answers only %s is named; 2 in 100 stop the run', async (_, answer) => {
    const pages = { ...many(99), '/bad': answer };
    const s = await site({ sitemap: Object.keys(pages), pages });
    const { pages: got } = await read(s);
    expect(got.filter((p) => p.error).map((p) => p.url)).toEqual(['/bad']);
    s.pages['/p5'] = answer;
    await expect(read(s)).rejects.toThrow(/2 of 100 addresses cannot be read, more than 1 in 100: \/bad .*\/p5/);
  });

  test('a site that refuses everything is left alone after about 10 pages', async () => {
    const pages = Object.fromEntries(Object.keys(many(300)).map((u) => [u, refuse]));
    const s = await site({ sitemap: Object.keys(pages), pages });
    await expect(read(s)).rejects.toThrow(/more than 1 in 100/);
    expect(new Set(s.asked).size).toBeLessThanOrEqual(2 + 10 + 4);
  });

  test.each([
    ['its index', '/sitemap.xml', refuse],
    ['one of its parts', '/pages-sitemap.xml', () => ({ status: 500 })],
    ['a part that is gone', '/pages-sitemap.xml', () => ({ status: 404 })],
    ['a part cut short', '/pages-sitemap.xml', () => ({ status: 200, headers: { 'content-type': 'application/xml' }, body: '<urlset><url><loc>http://x/a</loc></url>' })],
    ['an index with no part', '/sitemap.xml', () => ({ status: 200, body: '<sitemapindex></sitemapindex>' })],
  ])('a sitemap that cannot be read (%s) stops the command, and no file is written', async (_, url, answer) => {
    const s = await site({ sitemap: ['/'], pages: { '/': {} } });
    const files = await savedLists(s, ['/']);
    s.pages[url] = answer;
    const out = path.join(folder, 'out');
    await expect(liveCheck(['--out', out], { live: { origin: s.origin, ...FAST }, files, log: () => {} })).rejects.toThrow(/the sitemap cannot be read/);
    expect(fs.existsSync(out)).toBe(false);
  });

  test('kept answers are used again instead of asking', async () => {
    const s = await site({ sitemap: ['/'], pages: { '/': { links: ['/b'] }, '/b': {} } });
    const rawDir = path.join(folder, 'raw');
    const first = await read(s, {}, { rawDir });
    const n = s.asked.length;
    expect(await read(s, {}, { rawDir })).toEqual(first);
    expect(s.asked).toHaveLength(n);
  });

  test('files a page links to, its feed and the sitemap\'s own parts are files that must keep working; what is left out is named', async () => {
    const s = await site({
      sitemap: ['/'],
      pages: {
        '/': () => ({ status: 200, body: html({ links: ['/_files/ugd/journal.pdf', '/cart-page'] }).replace('</head>', '<link rel="alternate" type="application/rss+xml" href="/blog-feed.xml"><link rel="stylesheet" href="/x.css"></head>') }),
      },
    });
    const { files, sitemapParts, leftOut } = await read(s, { old: ['/api/a', '/old.pdf'] });
    expect(files).toEqual(['/_files/ugd/journal.pdf', '/blog-feed.xml', '/pages-sitemap.xml', '/sitemap.xml']);
    expect(sitemapParts).toEqual({ '/pages-sitemap.xml': 1 });
    expect(leftOut['Wix and site services']).toEqual(['/api/a']);
    expect(leftOut['files and pictures']).toEqual(['/_files/ugd/journal.pdf', '/blog-feed.xml', '/old.pdf']);
  });

  test('Wix\'s own page list, which every page carries, is a source: a page no link or list names is read', async () => {
    const list = '<script>{"routes":{".\\/psychiatry":{"type":"Static","pageId":"a"},".\\/cart-page":{"type":"Static","pageId":"b"}},"pageRoles":{"b":{"title":"X","pageUriSEO":"psychotherapy"}}}</script>';
    const s = await site({
      sitemap: ['/'],
      pages: { '/': () => ({ status: 200, body: html().replace('</body>', `${list}</body>`) }), '/psychiatry': {}, '/psychotherapy': {}, '/cart-page': {} },
    });
    const { pages, leftOut } = await read(s);
    expect(pages.map((p) => [p.url, p.listed])).toEqual([['/', undefined], ['/psychiatry', true], ['/psychotherapy', true]]);
    expect(leftOut['cart and checkout']).toEqual(['/cart-page']);
  });

  test('every numbered page koott.in serves is read: three posts to a page of a category or tag, twenty to a page of the blog', async () => {
    const counts = '<style>:root{--pagination-category-pageSize: 3;}</style><script>"{\\"postCount\\":7,\\"url\\":{\\"base\\":\\"https:\\/\\/www.koott.in\\",\\"path\\":\\"\\/blog\\/categories\\/adhd\\"}},{\\"postCount\\":3,\\"url\\":{\\"base\\":\\"\\",\\"path\\":\\"\\/blog\\/tags\\/ocd\\"}}"</script>';
    const posts = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`/post/p${i}`, {}]));
    const s = await site({
      sitemap: ['/blog', ...Object.keys(posts)],
      pages: { ...posts, '/blog': () => ({ status: 200, body: html().replace('</body>', `${counts}</body>`) }) },
    });
    const { pages } = await read(s);
    expect(pages.map((p) => p.url).filter((u) => /\/page\//.test(u))).toEqual(['/blog/categories/adhd/page/2', '/blog/categories/adhd/page/3', '/blog/page/2']);
  });

  test('a page that moves on, or whose canonical is another address, is no post or person of its own', async () => {
    const s = await site({
      sitemap: ['/service-page/a-b'],
      pages: { '/service-page/a-b': {}, '/service-page/a': () => ({ status: 200, body: html({}, `${s.origin}/service-page/a-b`) }), '/post/old': { to: '/post/new' }, '/post/new': {} },
    });
    const { pages } = await read(s, { old: ['/service-page/a', '/post/old'] });
    expect(pages.filter((p) => p.status === 200).map((p) => [p.url, p.kind])).toEqual([['/post/new', 'post'], ['/post/old', 'page'], ['/service-page/a', 'page'], ['/service-page/a-b', 'therapist']]);
  });

  test('addresses, kinds and links', () => {
    expect(addressKey('https://www.koott.in/jobs/a-%e2%80%94-b/?x=1#y')).toBe('/jobs/a-—-b');
    expect(addressKey('/100%')).toBe('/100%');
    expect(['/post/a', '/service-page/a', '/blog/categories/a', '/blog/categories/a/page/2', '/members-area/1/profile', '/event-details/a', '/jobs/a', '/jobs', '/blog/tags/a'].map(kindOf))
      .toEqual(['post', 'therapist', 'category', 'page', 'member', 'event', 'job', 'page', 'page']);
    expect(linksOf('<a href="https://koott.in/a?b">x</a><!-- <a href="/no"> --><script>"<a href=\'/no2\'>"</script><area href="b"><a href="https://api.koott.in/c">', 'https://www.koott.in/post/x').sort())
      .toEqual(['/a', '/post/b']);
  });
});

// ---- criteria 2 and 3 ---------------------------------------------------------------

/** The live site before, and the same site after six things happened to it. */
async function changedSite() {
  const live = await site({
    sitemap: ['/', '/about-us', '/anxiety-treatment', '/post/first', '/post/edited', '/workshops'],
    pages: {
      '/': { links: ['/about-us'] }, '/about-us': { title: 'About | Koott' }, '/anxiety-treatment': { title: 'Anxiety | Koott' },
      '/post/first': { title: 'First' }, '/post/edited': { title: 'Edited, before' }, '/workshops': { title: 'Workshops' },
    },
  });
  const files = await savedLists(live, Object.keys(live.pages));
  live.pages['/post/new-post'] = { title: 'A new post' };
  live.pages['/service-page/new-person'] = { title: 'A new person' };
  live.pages['/'].links = ['/about-us', '/post/new-post', '/service-page/new-person'];
  live.pages['/offer'] = { title: 'An offer' };
  live.pages['/post/first'].links = ['/offer'];
  live.pages['/anxiety-treatment'].title = 'Anxiety help | Koott';
  live.pages['/post/edited'].title = 'Edited, after';
  delete live.pages['/workshops'];
  // The new site has all of it: /offer and /workshops as one 308 each.
  const newSite = await site({
    pages: { ...Object.fromEntries(Object.entries(live.pages).map(([u, { title }]) => [u, { title }])), '/event-list': {} },
  });
  newSite.pages['/offer'] = { to: '/plans-pricing', status: 308 };
  newSite.pages['/plans-pricing'] = { title: 'An offer' };
  newSite.pages['/workshops'] = { to: '/event-list', status: 308 };
  const out = path.join(folder, 'out');
  const said = [];
  const check = (argv = []) => liveCheck(['--out', out, '--new-site', newSite.origin, ...argv], { live: { origin: live.origin, ...FAST }, files, log: (l) => said.push(l) });
  return { live, newSite, files, out, check, said, report: () => fs.readFileSync(path.join(out, 'report.txt'), 'utf8') };
}
/** The lines under one heading of the report. */
const under = (text, heading) => {
  const blocks = text.split('\n\n').filter((b) => b.startsWith(heading));
  return blocks.length ? blocks[0].trimEnd().split('\n').slice(1).join('\n') : '';
};

describe('the report says what changed and what it means', () => {
  test('each change is under its own heading, with the new site\'s answer; the unchanged page is not listed', async () => {
    const t = await changedSite();
    expect(await t.check()).toBe(4); // all of it is answered, and something changed
    const text = t.report();
    expect(under(text, 'New posts')).toMatch(/^ {2}\/post\/new-post {2}new site: 200\n.*"A new post"; not in the saved list or the old-address list; linked from \/$/);
    expect(under(text, 'New therapists')).toMatch(/^ {2}\/service-page\/new-person {2}new site: 200\n.*"A new person"/);
    expect(under(text, 'New hidden pages')).toMatch(/^ {2}\/offer {2}new site: 308 to \/plans-pricing, then 200\n.*linked from \/post\/first$/);
    expect(under(text, 'Changed title or description, WRITTEN IN THE CODE')).toBe('  /anxiety-treatment  new site: 200\n      title before: "Anxiety | Koott"\n      title after:  "Anxiety help | Koott"');
    expect(under(text, 'Changed title or description, stored content')).toBe('  /post/edited  new site: 200\n      title before: "Edited, before"\n      title after:  "Edited, after"');
    expect(under(text, 'Gone from the live site')).toBe('  /workshops  live answers 404  new site: 308 to /event-list, then 200');
    expect(text).not.toContain('/about-us');
    expect(text).toContain('Live addresses: 8 (4 page, 3 post, 1 therapist)');
    expect(t.said.join('\n')).toContain(text);
  });

  test('a temporary redirect is an answer only where a person decided it, and only to the page they named', async () => {
    const t = await changedSite();
    t.newSite.pages['/offer'] = { to: '/plans-pricing', status: 307 };
    const saved = fs.readFileSync(t.files.old, 'utf8');
    const withRow = (row) => fs.writeFileSync(t.files.old, JSON.stringify([...JSON.parse(saved), { path: '/offer', from: ['decided'], expect: 307, to: '/plans-pricing', ...row }]));
    withRow({});
    expect(await t.check()).toBe(4);
    expect(under(t.report(), 'NO ANSWER on the new site')).toBe('');
    for (const row of [{ to: '/about-us' }, { expect: 308 }, { from: ['koott.in, found by the live-site check (page)'] }]) {
      withRow(row);
      expect(await t.check()).toBe(1);
    }
  });

  test.each([
    ['a live page the new site does not have', '/about-us', undefined, /\/about-us {2}new site: 404/],
    ['a temporary redirect', '/offer', { to: '/plans-pricing', status: 307 }, /\/offer {2}new site: not a permanent redirect: 307/],
    ['two redirects', '/offer', { to: '/workshops', status: 308 }, /\/offer {2}new site: 2 redirects/],
    ['a redirect to nothing', '/offer', { to: '/nowhere', status: 308 }, /\/offer {2}new site: 308 to \/nowhere, then 404/],
    ['a page gone from live that the new site lost too', '/workshops', undefined, /\/workshops {2}new site: 404/],
  ])('it fails on %s and names it', async (_, url, page, line) => {
    const t = await changedSite();
    if (page) t.newSite.pages[url] = page; else delete t.newSite.pages[url];
    expect(await t.check()).toBe(1);
    expect(under(t.report(), 'NO ANSWER on the new site')).toMatch(line);
  });

  // More than 100 addresses only where one of them may fail to be read (the allowance is 1 in 100).
  test.each([
    ['0 nothing to do, 4 something changed', 5, async ({ live, check }) => {
      expect(await check()).toBe(0);
      live.pages['/post/a'] = { title: 'A, edited' };
      expect(await check()).toBe(4);
    }],
    ['3 not read whole, 1 no answer; the worst one wins', 101, async ({ live, newSite, check }) => {
      live.pages['/post/a'] = { title: 'A, edited' };
      live.pages['/p3'] = refuse;
      expect(await check()).toBe(3);
      delete newSite.pages['/p4'];
      expect(await check()).toBe(1);
    }],
  ])('exit codes: %s', async (_, n, steps) => {
    const live = await site({ sitemap: ['/', '/post/a'], pages: { ...many(n), '/': { links: Object.keys(many(n)) }, '/post/a': { title: 'A' } } });
    const newSite = await site({ pages: { ...live.pages } });
    const files = await savedLists(live, Object.keys(live.pages));
    const check = () => liveCheck(['--out', path.join(folder, 'out'), '--new-site', newSite.origin], { live: { origin: live.origin, ...FAST }, files, log: () => {} });
    await steps({ live, newSite, check });
  });

  test('"404 | Koott" with a 200 is no page: counted under its own heading, and gone when it is a saved one', async () => {
    const t = await changedSite();
    const gone = () => ({ status: 200, body: html({ title: '404 | Koott' }) });
    t.live.pages['/about-us'] = gone;
    t.live.pages['/fan-page'] = gone;
    t.live.pages['/post/first'].links.push('/fan-page');
    await t.check();
    const text = t.report();
    expect(under(text, 'Not a page: koott.in answers 200 with its own "404 | Koott"')).toBe('  /fan-page');
    expect(under(text, 'Gone from the live site')).toMatch(/^ {2}\/about-us {2}live answers 200, "404 \| Koott" {2}new site: 200$/m);
    expect(text).not.toContain('title after:  "404');
    expect(text).toContain('Live addresses: 7 (3 page, 3 post, 1 therapist)');
  });

  test('a new page caught only by a rule that sends everything under a path to one page is shown for a decision', async () => {
    const t = await changedSite();
    const listing = { to: '/book-malayali-psychologists', status: 308 };
    t.live.pages['/pricing-plans/diwali-plan'] = { title: 'Diwali offer' };
    t.live.pages['/members-area/78c4b254/events'] = { title: 'Events' };
    t.live.pages['/book-malayali-psychologists'] = { title: 'Our therapists' };
    t.live.pages['/post/first'].links.push('/pricing-plans/diwali-plan', '/members-area/78c4b254/events', '/book-malayali-psychologists');
    Object.assign(t.newSite.pages, { '/pricing-plans/diwali-plan': listing, '/members-area/78c4b254/events': { to: '/book-malayali-psychologists', status: 308 }, '/book-malayali-psychologists': { title: 'Our therapists' } });
    expect(await t.check()).toBe(4);
    const heading = 'New, and caught only by a rule for every address under a path';
    expect(under(t.report(), heading)).toMatch(/^ {2}\/pricing-plans\/diwali-plan {2}new site: 308 to \/book-malayali-psychologists, then 200\n.*"Diwali offer"/);
    expect(under(t.report(), heading)).not.toContain('/members-area'); // that rule keeps the author: the same thing

    const said = [];
    const accept = (argv = []) => liveAccept(['--capture', path.join(t.out, 'capture.json'), '--new-site', t.newSite.origin, ...argv], { files: t.files, today: '2026-12-23', log: (l) => said.push(l) });
    expect(await accept()).toBe(1);
    expect(said.join('\n')).toMatch(/Not added: .*\n(.*\n)* {2}\/pricing-plans\/diwali-plan {2}caught only by the rule \/pricing-plans\/:path\*/);
    expect(readLists(t.files).old.map((r) => r.path)).not.toContain('/pricing-plans/diwali-plan');
    await accept(['--also', '/pricing-plans/diwali-plan']);
    expect(readLists(t.files).old.find((r) => r.path === '/pricing-plans/diwali-plan')).toMatchObject({ expect: 308, to: '/book-malayali-psychologists' });
    await t.check();
    expect(under(t.report(), heading)).toBe('');
  });

  test('a file koott.in links to must be answered too, and everything left out by rule is named', async () => {
    const t = await changedSite();
    t.live.pages['/post/first'].links.push('/_files/ugd/journal.pdf', '/cart-page');
    expect(await t.check()).toBe(1);
    expect(under(t.report(), 'NO ANSWER on the new site')).toBe('  /_files/ugd/journal.pdf  new site: 404');
    expect(under(t.report(), 'Left out by rule')).toBe('  files and pictures: /_files/ugd/journal.pdf\n  cart and checkout: /cart-page');
    t.newSite.pages['/_files/ugd/journal.pdf'] = () => ({ status: 200, headers: { 'content-type': 'application/pdf' }, body: '%PDF' });
    expect(await t.check()).toBe(4);
  });

  test('a part of the sitemap that is gone, empty or much shorter than last time is a warning', async () => {
    const t = await changedSite();
    const saved = JSON.parse(fs.readFileSync(t.files.urls, 'utf8'));
    const was = (parts) => fs.writeFileSync(t.files.urls, `${JSON.stringify({ ...saved, sitemapParts: parts })}\n`);
    was({ '/pages-sitemap.xml': 6 });
    expect(await t.check()).toBe(4);
    expect(under(t.report(), 'Parts of the live sitemap')).toBe('');
    was({ '/pages-sitemap.xml': 7, '/blog-posts-sitemap.xml': 170, '/first-chunk-sitemap.xml': 0 });
    expect(await t.check()).toBe(3);
    expect(under(t.report(), 'Parts of the live sitemap')).toBe('  /blog-posts-sitemap.xml  170 addresses last time, the part is gone now\n  /pages-sitemap.xml  7 addresses last time, 6 now');
  });

  test('new and changed content pages go to the backup refresh, in its own format', async () => {
    const t = await changedSite();
    await t.check();
    const lines = fs.readFileSync(path.join(t.out, 'refresh-list.txt'), 'utf8').trim().split('\n');
    expect(lines.filter((l) => !l.startsWith('#'))).toEqual(['/post/edited', '/post/new-post', '/service-page/new-person']);
  });

  test('worked out from the code: served, one 308, content still to load, or no page', async () => {
    const answer = await staticAnswers();
    expect(await answer('/about-us')).toEqual({ ok: true, expect: 200, text: '200' });
    expect(await answer('/booktherapist')).toEqual({ ok: true, expect: 308, to: '/book-malayali-psychologists', text: '308 to /book-malayali-psychologists, then 200' });
    expect(await answer('/post/ocd-self-test')).toMatchObject({ ok: true });
    expect(await answer('/service-page/madhuri-anil-pawar')).toMatchObject({ ok: true });
    expect(await answer('/post/not-loaded-yet')).toMatchObject({ ok: false, text: expect.stringMatching(/until its content is loaded/) });
    expect(await answer('/service-page/shuhaima-hanna-katti')).toMatchObject({ ok: true, expect: 308, to: '/service-page/shuhaima-katti' });
    // A therapist's booking page: one 308 to the profile, an old name slug included; no one, no page.
    expect(await answer('/booking-calendar/madhuri-anil-pawar')).toMatchObject({ ok: true, expect: 308, to: '/service-page/madhuri-anil-pawar' });
    expect(await answer('/booking-calendar/shuhaima-hanna-katti')).toMatchObject({ ok: true, expect: 308, to: '/service-page/shuhaima-katti' });
    expect(await answer('/booking-calendar/no-one-here')).toMatchObject({ ok: false, text: '404, no such therapist' });
    expect(await answer('/booking-calendar/koottukaari')).toMatchObject({ ok: true, expect: 308, to: '/plans-pricing' });
    expect(await answer('/no-such-page')).toEqual({ ok: false, expect: 200, text: '404, no page there' });
    expect(await answer('/blog/no-such-post')).toMatchObject({ ok: false, text: expect.stringMatching(/^308 to \/post\/no-such-post, then 404/) });
  });
});

describe('nothing changes by itself', () => {
  const accept = (t, argv = [], o = {}) => {
    const said = [];
    return liveAccept(['--capture', path.join(t.out, 'capture.json'), '--new-site', t.newSite.origin, ...argv], { files: t.files, today: '2026-12-23', log: (l) => said.push(l), ...o })
      .then((code) => ({ code, said: said.join('\n') }));
  };

  test('the check leaves the saved lists byte for byte as they were, and writes only its three files', async () => {
    const t = await changedSite();
    const before = bytes(t.files);
    await t.check();
    expect(bytes(t.files)).toEqual(before);
    expect(fs.readdirSync(folder).sort()).toEqual(['baseline.json', 'hidden.json', 'old.json', 'out', 'urls.json']);
    expect(fs.readdirSync(t.out).sort()).toEqual(['capture.json', 'refresh-list.txt', 'report.txt']);
  });

  test('accept adds to both lists, follows stored content, and leaves out what is written in the code', async () => {
    const t = await changedSite();
    await t.check();
    const before = readLists(t.files);
    const { code, said } = await accept(t);
    expect(code).toBe(1); // something waits for a decision
    const now = readLists(t.files);
    const added = ['/offer', '/post/new-post', '/service-page/new-person'];
    expect(now.urls.map((r) => r.url)).toEqual([...before.urls.map((r) => r.url), ...added].sort());
    expect(now.baseline.map((r) => r.url)).toEqual(now.urls.map((r) => r.url));
    expect(now.old).toEqual([...before.old,
      { path: '/offer', from: ['koott.in, found by the live-site check (page)'], expect: 308, to: '/plans-pricing' },
      { path: '/post/new-post', from: ['koott.in, found by the live-site check (post)'], expect: 200 },
      { path: '/service-page/new-person', from: ['koott.in, found by the live-site check (therapist)'], expect: 200 },
      ...['/pages-sitemap.xml', '/sitemap.xml'].map((p) => ({ path: p, from: ['koott.in, found by the live-site check (file)'], expect: 200 })),
    ]);
    const title = (l, u) => l.baseline.find((r) => r.url === u).title;
    expect(title(now, '/post/new-post')).toBe('A new post');
    expect(title(now, '/post/edited')).toBe('Edited, after');
    expect(title(now, '/anxiety-treatment')).toBe('Anxiety | Koott');
    expect(said).toMatch(/Changed, as on the live site \(1\)\n {2}\/post\/edited\n {6}title before: "Edited, before"\n {6}title after: {2}"Edited, after"/);
    expect(said).toMatch(/need a decision \(1\)\n {2}\/anxiety-treatment\n {6}title before: "Anxiety \| Koott"\n {6}title after: {2}"Anxiety help \| Koott"/);

    // Once more: nothing left to accept.
    const settled = bytes(t.files);
    expect((await accept(t, [], { today: '2026-12-24' })).said).toContain('Nothing to accept: no file changed.');
    expect(bytes(t.files)).toEqual(settled);
  });

  test('a stored page that lost its title, description, canonical, h1 or structured data is held back until it is named', async () => {
    const full = { url: '/post/a', kind: 'post', status: 200, chain: [], title: 'Five signs | Koott', description: 'Words.', canonical: 'https://www.koott.in/post/a', robots: 'index', h1Count: 1, h1: ['Five signs'], ldTypes: ['BlogPosting', 'ImageObject'] };
    const lists = { urls: [{ url: '/post/a', kind: 'post' }], baseline: [full], old: [{ path: '/post/a', from: ['live-urls'], expect: 200 }] };
    const plan = (now, also) => planAccept({ capture: { pages: [{ ...full, ...now }] }, lists, answer: async () => ({ ok: true, expect: 200 }), also });
    for (const [now, lost] of [
      [{ title: 'Koott' }, 'title'], [{ title: 'Koott Care™ ' }, 'title'], [{ title: null }, 'title'], [{ description: null }, 'description'], [{ canonical: null }, 'canonical'],
      [{ h1Count: 0, h1: [] }, 'h1'], [{ ldTypes: ['ImageObject'] }, 'structured data'],
    ]) {
      const held = await plan({ ...now, robots: 'index, follow' });
      expect([now, held.changed, held.lost.map((r) => [r.url, r.lost])]).toEqual([now, [], [['/post/a', [lost]]]]);
      expect(held.lists.baseline).toEqual([full]);
      expect((await plan(now, ['/post/a'])).changed.map((r) => r.url)).toEqual(['/post/a']);
    }
    expect((await plan({ title: 'Six signs', ldTypes: [...full.ldTypes, 'FAQPage'] })).changed).toHaveLength(1);

    const t = await changedSite();
    t.live.pages['/post/edited'].title = 'Koott';
    await t.check();
    expect(under(t.report(), 'Lost its own title')).toMatch(/^ {2}\/post\/edited {2}new site: 200 {2}lost: title\n {6}title before: "Edited, before"\n {6}title after: {2}"Koott"$/);
    const { code, said } = await accept(t);
    expect(code).toBe(1);
    expect(said).toMatch(/Held back: .*\(1\)\n {2}\/post\/edited {2}lost: title/);
    expect(readLists(t.files).baseline.find((r) => r.url === '/post/edited').title).toBe('Edited, before');
  });

  test('accept keeps the length of each sitemap part, and a large drop only when that part is named', async () => {
    const t = await changedSite();
    await t.check();
    await accept(t);
    expect(readLists(t.files).urlsMeta.sitemapParts).toEqual({ '/pages-sitemap.xml': 6 });
    const file = path.join(t.out, 'capture.json');
    const capture = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(file, JSON.stringify({ ...capture, sitemapParts: { '/pages-sitemap.xml': 0 } }));
    expect((await accept(t)).said).toContain('/pages-sitemap.xml  6 addresses last time, none now');
    expect(readLists(t.files).urlsMeta.sitemapParts).toEqual({ '/pages-sitemap.xml': 6 });
    await accept(t, ['--also', '/pages-sitemap.xml']);
    expect(readLists(t.files).urlsMeta.sitemapParts).toEqual({ '/pages-sitemap.xml': 0 });
  });

  test('a page whose words are in the code is accepted only when it is named', async () => {
    const t = await changedSite();
    await t.check();
    const { code } = await accept(t, ['--also', '/anxiety-treatment']);
    expect(code).toBe(0);
    expect(readLists(t.files).baseline.find((r) => r.url === '/anxiety-treatment').title).toBe('Anxiety help | Koott');
    await expect(accept(t, ['--also', '/no-such-page'])).rejects.toThrow(/--also names \/no-such-page/);
  });

  test('an author page\'s title is written in the code, so it waits; a peer-listener plan is not a person', async () => {
    const entry = (url, kind, title) => ({ url, kind, status: 200, chain: [], title, description: null, canonical: null, robots: null, h1Count: 1, h1: ['A'], ldTypes: [] });
    const was = [entry('/members-area/a1/profile', 'member', 'Member Page | Koott'), entry('/service-page/koottukaari', 'therapist', 'Plan')];
    const lists = { urls: was.map(({ url, kind }) => ({ url, kind })), baseline: was, old: was.map((r) => ({ path: r.url, from: ['live-urls'], expect: 200 })) };
    const plan = await planAccept({ capture: { pages: was.map((r) => ({ ...r, title: 'Other' })) }, lists, answer: async () => ({ ok: true, expect: 200 }) });
    expect(plan.waiting.map((r) => r.url)).toEqual(was.map((r) => r.url));
    expect(plan.lists.baseline).toEqual(was);
  });

  test('accept refuses to remove an address', async () => {
    const t = await changedSite();
    await t.check();
    const gone = (l) => [l.urls, l.baseline, l.old].map((rows) => rows.find((r) => (r.url ?? r.path) === '/workshops'));
    const before = gone(readLists(t.files));
    const { said } = await accept(t);
    expect(said).toMatch(/removal refused: an address never leaves the list \(1\)\n {2}\/workshops {2}the live site answers 404/);
    expect(gone(readLists(t.files))).toEqual(before);

    // A capture that lacks a saved address, and an option to remove one: refused, nothing written.
    const now = bytes(t.files);
    const file = path.join(t.out, 'capture.json');
    const capture = JSON.parse(fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(file, JSON.stringify({ ...capture, pages: capture.pages.filter((p) => p.url !== '/about-us') }));
    await expect(accept(t)).rejects.toThrow(/refused: .*\/about-us/);
    await expect(accept(t, ['--remove', '/about-us'])).rejects.toThrow(/--remove/);
    expect(bytes(t.files)).toEqual(now);
    expect(() => refuseRemoval('the list', [{ url: '/a' }, { path: '/b' }], [{ url: '/a' }])).toThrow(/would lose \/b/);
  });

  test('an address with no answer on the new site is named and not added; a dry run writes nothing', async () => {
    const t = await changedSite();
    await t.check();
    const before = bytes(t.files);
    delete t.newSite.pages['/offer'];
    const dry = await accept(t, ['--dry-run']);
    expect(dry.said).toMatch(/Not added: no answer of its own on the new site \(1\)\n {2}\/offer/);
    expect(bytes(t.files)).toEqual(before);
    await accept(t);
    const now = readLists(t.files);
    expect([...now.urls, ...now.old].map((r) => r.url ?? r.path)).not.toContain('/offer');
  });

  test('a new address whose page says something else on the new site must answer, and waits for a decision on its words', async () => {
    const t = await changedSite();
    await t.check();
    t.newSite.pages['/plans-pricing'].title = 'Pricing | Koott';
    const { code, said } = await accept(t);
    expect(code).toBe(1);
    expect(said).toMatch(/\/offer\n {6}title: new site "Pricing \| Koott"; live "An offer"/);
    const now = readLists(t.files);
    expect(now.old.map((r) => r.path)).toContain('/offer');
    expect(now.urls.map((r) => r.url)).not.toContain('/offer');
    // From then on the check lists it as answered and not held; --also accepts the live words.
    expect(await t.check()).toBe(4);
    expect(under(t.report(), 'On one list only')).toMatch(/^ {2}\/offer {2}new site: 308/);
    await accept(t, ['--also', '/offer']);
    expect(readLists(t.files).baseline.find((r) => r.url === '/offer').title).toBe('An offer');
  });

  test('a hidden page that moves to another live page is held by the old-address list alone, and is settled', async () => {
    const t = await changedSite();
    t.newSite.pages['/offer'] = { to: '/about-us', status: 308 };
    await t.check();
    const { said } = await accept(t);
    expect(said).toMatch(/\/offer {2}page, to the old-address list\n/);
    expect(said).not.toMatch(/\/offer\n {6}title/);
    const now = readLists(t.files);
    expect(now.old.find((r) => r.path === '/offer')).toMatchObject({ expect: 308, to: '/about-us' });
    expect(now.urls.map((r) => r.url)).not.toContain('/offer');
    expect(await t.check()).toBe(4);
    expect(under(t.report(), 'Moved: one permanent redirect')).toBe('  /offer  new site: 308 to /about-us, then 200');
    expect(under(t.report(), 'On one list only')).toBe('');
  });

  test('a move that was decided (a row the accept step did not write) is settled too; its own row is not a decision', async () => {
    const t = await changedSite();
    const row = { path: '/offer', from: ['a decision'], expect: 308, to: '/plans-pricing' };
    t.newSite.pages['/plans-pricing'].title = 'Pricing | Koott';
    fs.writeFileSync(t.files.old, fs.readFileSync(t.files.old, 'utf8').replace(/\n\]\n*$/, `,\n  ${JSON.stringify(row)}\n]\n`));
    await t.check();
    expect(under(t.report(), 'Moved: one permanent redirect')).toContain('/offer');
    expect((await accept(t)).said).not.toContain('/offer');
  });

  test('a saved post that now moves to another page waits: the new site still has the post', async () => {
    const t = await changedSite();
    t.live.pages['/post/edited'] = { to: '/post/first' };
    await t.check();
    expect(under(t.report(), 'Changed title or description, WRITTEN')).toContain('/post/edited');
    expect(fs.readFileSync(path.join(t.out, 'refresh-list.txt'), 'utf8')).not.toContain('/post/edited');
    await accept(t);
    expect(readLists(t.files).baseline.find((r) => r.url === '/post/edited')).toMatchObject({ title: 'Edited, before', chain: [] });
  });

  test('a page that could not be read keeps its saved details', async () => {
    const pages = many(120);
    const live = await site({ sitemap: Object.keys(pages), pages: { ...pages } });
    const newSite = await site({ pages });
    const files = await savedLists(live, Object.keys(pages));
    live.pages['/p3'] = refuse;
    const out = path.join(folder, 'out');
    expect(await liveCheck(['--out', out, '--new-site', newSite.origin], { live: { origin: live.origin, ...FAST }, files, log: () => {} })).toBe(3);
    expect(under(fs.readFileSync(path.join(out, 'report.txt'), 'utf8'), 'Could not be read')).toBe('  /p3  HTTP 429  new site: 200');
    const before = readLists(files).baseline;
    await accept({ files, out, newSite });
    expect(readLists(files).baseline).toEqual(before);
  });
});

// ---- the lists themselves -------------------------------------------------------------

describe('the saved lists', () => {
  const lists = readLists(LIST_FILES);
  test('are written back exactly as they are, so accepting nothing changes nothing', () => {
    const text = listTexts(lists);
    for (const k of ['urls', 'baseline', 'old']) expect(text[k] === fs.readFileSync(LIST_FILES[k], 'utf8')).toBe(true);
  });
  test('hold the nine addresses found on 22 December, and the hidden pages keep answering', () => {
    const has = (rows, u) => rows.some((r) => (r.url ?? r.path) === u);
    const inBoth = (u) => [lists.urls, lists.baseline, lists.old].every((rows) => has(rows, u));
    const nine = [
      '/post/adhd-signs-5-everyday-behaviours-we-often-miss', '/post/adhd-symptoms-in-adults-5-everyday-signs-we-often-miss',
      '/post/career-change-at-30-35-or-40-how-to-make-a-thoughtful-decision', '/post/career-clarity-quiz-for-students-india', '/post/ocd-self-test',
      '/members-area/a6ce2f99-a3f9-4f94-8832-bd4223a5384124137/profile', '/members-area/finance2476/profile', '/members-area/harikrznan77440/profile',
      '/service-page/madhuri-anil-pawar',
    ];
    expect(nine.filter((u) => !inBoth(u))).toEqual([]);
    expect(lists.hidden.filter((u) => !has(lists.old, u))).toEqual([]);
  });
});
