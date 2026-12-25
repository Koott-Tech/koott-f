// Story 15.1, reqs 2, 3 and 8: the SEO check's rules (e2e/seo/compare.mjs) and
// how it reads a page (e2e/seo/extract.mjs).
import {
  EXTRA_ROUTES, NOT_FOUND_ROUTES, brandCount, checkCanonicalsUnique, checkExtraRoute, checkNotFoundRoute, checkSitemapContent,
  checkSitemapTherapists, compareUrl, contentCanonicalPath, pathOnly, summarise,
} from '../../../e2e/seo/compare.mjs';
import { decodeEntities, extractSeo } from '../../../e2e/seo/extract.mjs';
import { LANDING_ALIASES } from '../../../e2e/seo/expectations.mjs';
import { passwordFor } from '../../../e2e/seo/password.mjs';

const HOME = {
  url: '/', kind: 'page', status: 200, chain: [],
  title: 'Online Counselling in Malayalam | Koott',
  description: 'Talk to Malayali psychologists.',
  canonical: 'https://www.koott.in', h1Count: 1, ldTypes: ['LocalBusiness', 'WebSite'],
};
const ANXIETY = {
  url: '/anxiety-treatment', kind: 'page', status: 200, chain: [],
  title: 'Malayali Psychologist for Anxiety Treatment | Koott',
  description: 'Get help for anxiety.',
  canonical: 'https://www.koott.in/anxiety-treatment', h1Count: 1, ldTypes: [],
};
const POST = {
  url: '/post/a-post', kind: 'post', status: 200, chain: [],
  title: 'A post', description: 'About it.', canonical: 'https://www.koott.in/post/a-post', h1Count: 1, ldTypes: ['BlogPosting'],
};
const baseline = new Map([HOME, ANXIETY, POST].map((e) => [e.url, e]));

/** What a build serves for a live entry when nothing is wrong. */
const same = (live, over = {}) => ({
  status: 200,
  chain: [],
  title: live.title,
  description: live.description,
  canonical: `http://localhost:3300${live.url === '/' ? '' : live.url}`,
  robots: 'noindex, nofollow',
  h1Count: 1,
  ldTypes: [...live.ldTypes, 'MedicalBusiness'],
  ...over,
});
const fields = (r) => r.problems.map((p) => p.field);

describe('compareUrl', () => {
  it('passes a page that matches live, and reports noindex as expected (req 8)', () => {
    const r = compareUrl(ANXIETY, same(ANXIETY), { baseline });
    expect(r.outcome).toBe('pass');
    expect(r.ok).toBe(true);
    expect(r.notes).toContain('noindex: expected in dev and demo');
  });

  // Req 3: a regression is caught and the field is named.
  it("fails a page whose title became Home's, naming the title", () => {
    const r = compareUrl(ANXIETY, same(ANXIETY, { title: HOME.title }), { baseline });
    expect(r.outcome).toBe('fail');
    expect(fields(r)).toEqual(['title']);
    expect(r.problems[0].message).toContain(HOME.title);
  });

  it('fails a page whose h1 was removed, naming the h1', () => {
    const r = compareUrl(ANXIETY, same(ANXIETY, { h1Count: 0 }), { baseline });
    expect(r.outcome).toBe('fail');
    expect(fields(r)).toEqual(['h1']);
  });

  it('fails two h1s, a changed description, a missing structured-data type', () => {
    expect(fields(compareUrl(ANXIETY, same(ANXIETY, { h1Count: 2 }), { baseline }))).toEqual(['h1']);
    expect(fields(compareUrl(ANXIETY, same(ANXIETY, { description: 'Other.' }), { baseline }))).toEqual(['description']);
    const r = compareUrl(HOME, same(HOME, { ldTypes: ['WebSite'] }), { baseline });
    expect(fields(r)).toEqual(['structured data']);
    expect(r.problems[0].message).toContain('LocalBusiness');
  });

  it("fails a canonical that is Home's or missing; any origin is fine", () => {
    expect(fields(compareUrl(ANXIETY, same(ANXIETY, { canonical: 'https://www.koott.in' }), { baseline }))).toEqual(['canonical']);
    expect(fields(compareUrl(ANXIETY, same(ANXIETY, { canonical: null }), { baseline }))).toEqual(['canonical']);
    expect(compareUrl(ANXIETY, same(ANXIETY, { canonical: 'https://www.koott.in/anxiety-treatment/' }), { baseline }).ok).toBe(true);
  });

  it('fails a lost page', () => {
    const r = compareUrl(ANXIETY, same(ANXIETY, { status: 404 }), { baseline });
    expect(fields(r)).toEqual(['status']);
    expect(r.outcome).toBe('fail');
  });

  it('fails a temporary hop and a second hop', () => {
    const moved = { url: '/workshops', kind: 'page', status: 200, chain: [], title: 'Workshops', description: '', canonical: null, h1Count: 0, ldTypes: [] };
    const r307 = compareUrl(moved, same(ANXIETY, { chain: [{ status: 307, to: '/anxiety-treatment' }] }), { baseline });
    expect(fields(r307)).toEqual(['temporary redirect']);
    const two = compareUrl(moved, same(ANXIETY, { chain: [{ status: 308, to: '/x' }, { status: 308, to: '/anxiety-treatment' }] }), { baseline });
    expect(fields(two)).toContain('redirects');
  });

  it('holds a URL moved by one 308 to its landing page: that page’s live entry and canonical', () => {
    const moved = { url: '/workshops', kind: 'page', status: 200, chain: [], title: 'Workshops | Koott', description: 'Old.', canonical: null, h1Count: 0, ldTypes: [] };
    const r = compareUrl(moved, same(ANXIETY, { chain: [{ status: 308, to: '/anxiety-treatment' }] }), { baseline });
    expect(r.outcome).toBe('pass');
    expect(r.against).toBe('/anxiety-treatment');
    // The landing page must carry its own canonical, not the old URL's.
    const wrong = compareUrl(moved, same(ANXIETY, { chain: [{ status: 308, to: '/anxiety-treatment' }], canonical: 'https://www.koott.in/workshops' }), { baseline });
    expect(fields(wrong)).toEqual(['canonical']);
  });

  it('holds a URL that lands on an alias to the live entry it stands for, with the landing path as canonical (story 6.3)', () => {
    const eventList = { url: '/event-list', kind: 'page', status: 200, chain: [], title: 'Events | Koott', description: null, canonical: 'https://www.koott.in/event-list', h1Count: 1, ldTypes: [] };
    const workshops = { url: '/workshops', kind: 'page', status: 200, chain: [], title: 'Workshops | Koott', description: null, canonical: 'https://www.koott.in/workshops', h1Count: 0, ldTypes: [] };
    const withList = new Map([...baseline, [eventList.url, eventList], [workshops.url, workshops]]);
    const events = (over = {}) => same(eventList, { chain: [{ status: 308, to: '/events' }], canonical: 'http://localhost:3300/events', description: 'Added.', ...over });
    // The mechanism, with story 6.3's alias (LANDING_ALIASES itself is empty since D6.1).
    const ctx = { baseline: withList, landingAliases: { '/events': '/event-list' } };
    for (const url of [eventList, workshops]) {
      const r = compareUrl(url, events(), ctx);
      expect(r.outcome).toBe('pass');
      expect(r.against).toBe('/event-list');
    }
    // Its canonical is its own (/events), not the live URL it stands for.
    expect(fields(compareUrl(workshops, events({ canonical: 'https://www.koott.in/event-list' }), ctx))).toEqual(['canonical']);
    // Without the alias /workshops would be held to its own live title.
    expect(fields(compareUrl(workshops, events(), { baseline: withList }))).toEqual(['title']);
    expect(LANDING_ALIASES).toEqual({});
  });

  it('D6.1: /workshops lands on /event-list, a live URL served at its own path, and is held to it without an alias', () => {
    const eventList = { url: '/event-list', kind: 'page', status: 200, chain: [], title: 'Events | Koott', description: null, canonical: 'https://www.koott.in/event-list', h1Count: 1, ldTypes: [] };
    const workshops = { url: '/workshops', kind: 'page', status: 200, chain: [], title: 'Workshops | Koott', description: null, canonical: 'https://www.koott.in/workshops', h1Count: 0, ldTypes: [] };
    const ctx = { baseline: new Map([...baseline, [eventList.url, eventList], [workshops.url, workshops]]), landingAliases: LANDING_ALIASES };
    const landed = same(eventList, { chain: [{ status: 308, to: '/event-list' }], canonical: 'http://localhost:3300/event-list' });
    const r = compareUrl(workshops, landed, ctx);
    expect(r.outcome).toBe('pass');
    expect(r.against).toBe('/event-list');
    // /event-list itself: no hop, its own canonical.
    expect(compareUrl(eventList, same(eventList, { canonical: 'http://localhost:3300/event-list' }), ctx).outcome).toBe('pass');
  });

  it('holds a URL moved to a path outside the baseline to its own live entry', () => {
    const local = same(POST, { chain: [{ status: 308, to: '/blog/a-post' }], canonical: 'http://localhost:3300/blog/a-post' });
    const r = compareUrl(POST, local, { baseline });
    expect(r.outcome).toBe('pass');
    expect(r.against).toBe('/post/a-post');
  });

  it('accepts an allowed EX-8 title and a description where live has none', () => {
    const live = { ...ANXIETY, title: 'Koott', description: '' };
    const local = same(ANXIETY, { title: 'Anxiety | Koott', description: 'Now described.' });
    expect(fields(compareUrl(live, local, { baseline }))).toEqual(['title']);
    const r = compareUrl(live, local, { baseline, allowedTitles: { '/anxiety-treatment': { title: 'Anxiety | Koott', reason: 'EX-8' } } });
    expect(r.outcome).toBe('pass');
    expect(r.notes.join(' ')).toMatch(/allowed improvement/);
    expect(r.notes.join(' ')).toMatch(/description: added/);
  });

  it('fails a title that names Koott twice', () => {
    const r = compareUrl(ANXIETY, same(ANXIETY, { title: 'Anxiety | Koott | Koott' }), { baseline });
    expect(r.problems.filter((p) => p.field === 'title')).toHaveLength(2);
  });

  it('labels a content URL that answers 404 or lacks its content fields as missing data, still failing', () => {
    const r404 = compareUrl(POST, same(POST, { status: 404 }), { baseline });
    expect(r404.outcome).toBe('missing data');
    expect(r404.ok).toBe(false);
    const wrongTitle = compareUrl(POST, same(POST, { title: 'Sample' }), { baseline });
    expect(wrongTitle.outcome).toBe('missing data');
    // A canonical problem is the code's, not missing data.
    expect(compareUrl(POST, same(POST, { canonical: null }), { baseline }).outcome).toBe('fail');
    // A page URL is never "missing data".
    expect(compareUrl(ANXIETY, same(ANXIETY, { status: 404 }), { baseline }).outcome).toBe('fail');
  });

  it('reports a listed exception without failing, and flags one that passes', () => {
    const exceptions = { '/anxiety-treatment': { reason: 'owned elsewhere', owner: '8.2' } };
    const r = compareUrl(ANXIETY, same(ANXIETY, { status: 404 }), { baseline, exceptions });
    expect(r.outcome).toBe('exception');
    expect(r.ok).toBe(true);
    const p = compareUrl(ANXIETY, same(ANXIETY), { baseline, exceptions });
    expect(p.outcome).toBe('pass');
    expect(p.notes.join(' ')).toMatch(/remove it/);
  });
});

describe('summarise', () => {
  it('counts per kind and exits non-zero on any failure, missing data included', () => {
    const results = [
      compareUrl(ANXIETY, same(ANXIETY), { baseline }),
      compareUrl(POST, same(POST, { status: 404 }), { baseline }),
    ];
    const s = summarise(results);
    expect(s.byKind.page.pass).toBe(1);
    expect(s.byKind.post['missing data']).toBe(1);
    expect(s.exitCode).toBe(1);
    expect(summarise([results[0]]).exitCode).toBe(0);
  });

  it('with allowMissingData (CI until 15.2), missing data counts but does not fail; other failures still do', () => {
    const missing = compareUrl(POST, same(POST, { status: 404 }), { baseline });
    const broken = compareUrl(ANXIETY, same(ANXIETY, { title: 'Home | Koott' }), { baseline });
    expect(missing.outcome).toBe('missing data');
    expect(broken.outcome).toBe('fail');
    const allowed = summarise([missing], { allowMissingData: true });
    expect(allowed.byKind.post['missing data']).toBe(1);
    expect(allowed.failing).toBe(1);
    expect(allowed.blocking).toBe(0);
    expect(allowed.exitCode).toBe(0);
    expect(summarise([missing, broken], { allowMissingData: true }).exitCode).toBe(1);
    expect(summarise([missing]).exitCode).toBe(1);
  });
});

describe('checkExtraRoute (req 5)', () => {
  it('covers /assessments, /better-parenting and /profile', () => {
    expect(EXTRA_ROUTES).toEqual(['/assessments', '/better-parenting', '/profile']);
  });
  it("fails Home's canonical or a double brand; passes own or no canonical", () => {
    const ok = { status: 200, chain: [], title: 'Better Parenting | Koott', canonical: 'http://x/better-parenting' };
    expect(checkExtraRoute('/better-parenting', ok).ok).toBe(true);
    expect(checkExtraRoute('/profile', { ...ok, canonical: null }).ok).toBe(true);
    expect(checkExtraRoute('/profile', { ...ok, canonical: 'http://x/' }).problems[0].field).toBe('canonical');
    expect(checkExtraRoute('/profile', { ...ok, canonical: null, title: 'A | Koott | Koott' }).problems[0].field).toBe('title');
  });
});

describe('checkNotFoundRoute', () => {
  it('passes only a real 404 for an unknown therapist slug', () => {
    expect(NOT_FOUND_ROUTES).toContain('/service-page/zzz-nobody-here');
    expect(checkNotFoundRoute('/service-page/x', { status: 404, chain: [] }).ok).toBe(true);
    const soft = checkNotFoundRoute('/service-page/x', { status: 200, chain: [], title: 'Page not found | Koott' });
    expect(soft.ok).toBe(false);
    expect(soft.problems[0].field).toBe('status');
    expect(checkNotFoundRoute('/service-page/x', { status: 404, chain: [{ status: 308, to: '/' }] }).ok).toBe(false);
  });
});

describe('helpers', () => {
  it('brandCount counts Koott and koott.in, not Koottukaari', () => {
    expect(brandCount('Koottukaari | Koott')).toBe(1);
    expect(brandCount('Articles | koott.in | Koott')).toBe(2);
  });
  it('pathOnly drops origin, query and trailing slash, and decodes', () => {
    expect(pathOnly('https://www.koott.in')).toBe('/');
    expect(pathOnly('http://localhost:3300/a/b/?q=1')).toBe('/a/b');
    expect(pathOnly('/jobs/a-%E2%80%94-b')).toBe('/jobs/a-—-b');
    expect(pathOnly(null)).toBe(null);
  });
  it('decodeEntities', () => {
    expect(decodeEntities('Plans &amp; Pricing &#x27;x&#39; &rsquo;')).toBe("Plans & Pricing 'x' ’");
  });
});

describe('extractSeo', () => {
  const html = `<!DOCTYPE html><html><head>
    <title>A &amp; B | Koott</title>
    <meta name="description" content="Desc &quot;q&quot;"/>
    <link rel="canonical" href="https://www.koott.in/a"/>
    <meta name="robots" content="noindex, nofollow"/>
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Person"},{"@type":["Service","Thing"]}]}</script>
    <script type="application/ld+json">[{"@type":"ImageObject"}]</script>
    <script type="application/ld+json">{broken</script>
    <script>var s = "<h1>not counted</h1>";</script>
  </head><body><!-- <h1>nor this</h1> --><h1 class="x">Meera <b>Nair</b></h1><h2>Sub</h2></body></html>`;

  it('reads every field', () => {
    const s = extractSeo(html);
    expect(s.title).toBe('A & B | Koott');
    expect(s.description).toBe('Desc "q"');
    expect(s.canonical).toBe('https://www.koott.in/a');
    expect(s.robots).toBe('noindex, nofollow');
    expect(s.h1Count).toBe(1);
    expect(s.h1).toEqual(['Meera Nair']);
    expect(s.ldTypes).toEqual(['ImageObject', 'Person', 'Service', 'Thing']);
    expect(s.ldErrors).toBe(1);
  });

  it('counts a removed h1 as zero and two as two', () => {
    expect(extractSeo(html.replace(/<h1 class="x">[\s\S]*?<\/h1>/, '')).h1Count).toBe(0);
    expect(extractSeo(html.replace('<h2>Sub</h2>', '<h1>Two</h1>')).h1Count).toBe(2);
  });
});

describe('the no-0041 run (production before koott-b 0041)', () => {
  const NEERAJA = { url: '/service-page/neeraja-s-mahesh', kind: 'therapist', status: 200, title: 'N', description: 'D', canonical: 'https://www.koott.in/service-page/neeraja-s-mahesh', h1Count: 1, ldTypes: [] };
  it('labels a 404 of a URL that needs 0041 data, neither pass nor plain fail', () => {
    const r = compareUrl(NEERAJA, { status: 404, chain: [] }, { needs0041: [NEERAJA.url] });
    expect(r.outcome).toBe('needs 0041');
    expect(r.ok).toBe(true);
    expect(r.notes.join(' ')).toMatch(/needs production data \(0041\)/);
    expect(summarise([r]).byKind.therapist['needs 0041']).toBe(1);
    expect(compareUrl(NEERAJA, { status: 404, chain: [] }).outcome).toBe('fail');
    expect(compareUrl(NEERAJA, { status: 500, chain: [] }, { needs0041: [NEERAJA.url] }).outcome).toBe('fail');
  });
  it('fails when two URLs land on pages sharing a canonical; a redirect to the page does not count', () => {
    const page = (canonical, chain = []) => ({ status: 200, chain, canonical });
    expect(checkCanonicalsUnique([
      { url: '/service-page/irene-mariam', local: page('http://x/service-page/irene-mariam') },
      { url: '/service-page/irene-cherian', local: page('http://x/service-page/irene-mariam', [{ status: 308, to: '/service-page/irene-mariam' }]) },
    ]).ok).toBe(true);
    const two = checkCanonicalsUnique([
      { url: '/service-page/irene-mariam', local: page('http://x/service-page/irene-mariam') },
      { url: '/service-page/irene-cherian', local: page('http://x/service-page/irene-mariam') },
    ]);
    expect(two.ok).toBe(false);
    expect(two.problems[0].message).toMatch(/irene-cherian/);
  });
  it('the sitemap must list exactly the expected therapist URLs', () => {
    const xml = (paths) => `<urlset>${['/', ...paths].map((p) => `<url><loc>https://x${p}</loc></url>`).join('')}</urlset>`;
    expect(checkSitemapTherapists(xml(['/service-page/irene-mariam']), ['/service-page/irene-mariam']).ok).toBe(true);
    const bad = checkSitemapTherapists(xml(['/service-page/irene-cherian']), ['/service-page/irene-mariam']);
    expect(bad.ok).toBe(false);
    expect(bad.problems.map((p) => p.message).join(' ')).toMatch(/not expected: \/service-page\/irene-cherian.*missing: \/service-page\/irene-mariam/);
    expect(checkSitemapTherapists('', []).ok).toBe(false);
  });
  it('the sitemap must list every live content URL at its canonical here (story 15.2)', () => {
    const xml = (paths) => `<urlset>${['/', ...paths].map((p) => `<url><loc>https://x${p}</loc></url>`).join('')}</urlset>`;
    // D6.1 (decision U1): every live content URL is canonical at its own path.
    expect(contentCanonicalPath('/post/a')).toBe('/post/a');
    expect(contentCanonicalPath('/event-details/e')).toBe('/event-details/e');
    expect(contentCanonicalPath('/jobs/psychiatrist-%E2%80%94-part-time')).toBe('/jobs/psychiatrist-—-part-time');
    const entries = [
      { url: '/post/a', kind: 'post' }, { url: '/event-details/e', kind: 'event' },
      { url: '/jobs/psychiatrist-%E2%80%94-part-time', kind: 'job' }, { url: '/members-area/m1/profile', kind: 'member' },
      { url: '/blog/categories/adhd', kind: 'category' }, { url: '/about-us', kind: 'page' },
    ];
    const all = ['/post/a', '/event-details/e', '/jobs/psychiatrist-%E2%80%94-part-time', '/members-area/m1/profile', '/blog/categories/adhd', '/post/newer'];
    expect(checkSitemapContent(xml(all), entries).ok).toBe(true);
    const bad = checkSitemapContent(xml(all.filter((p) => !p.startsWith('/event-details/'))), entries);
    expect(bad.ok).toBe(false);
    expect(bad.problems[0].message).toMatch(/missing 1: \/event-details\/e/);
    // The old koott-f paths no longer count.
    expect(checkSitemapContent(xml(['/blog/a', '/events/e', ...all.slice(2)]), entries).ok).toBe(false);
    expect(checkSitemapContent('', entries).ok).toBe(false);
  });
});

describe('the shared password of the beta', () => {
  const BASE = 'https://beta.example.test';
  const sent = (url, base = BASE, password = 'made-up: ü') => passwordFor(url, base, password).authorization;

  test('goes to the site under check, over https', () => {
    const [kind, code] = sent(`${BASE}/blog?a=1`).split(' ');
    expect([kind, Buffer.from(code, 'base64').toString('utf8')]).toEqual(['Basic', 'check:made-up: ü']);
    expect(sent('http://localhost:3500/', 'http://localhost:3500')).toMatch(/^Basic /);
  });

  test.each([
    ['another site a redirect leads to', 'https://www.koott.in/', BASE],
    ['the same name without https', 'http://beta.example.test/', 'http://beta.example.test'],
    ['another port', 'https://beta.example.test:8443/', BASE],
  ])('does not go to %s', (_, url, base) => { expect(sent(url, base)).toBeUndefined(); });

  test('without one nothing is sent', () => { expect(passwordFor(BASE, BASE, '')).toEqual({}); });
});
