// Story 15.1, req 5: the generated sitemap lists today's URLs: therapists at
// /service-page/<slug>, /plans-pricing, and no hard-coded dated event.
import sitemap from '@/app/sitemap';

const SITE = 'https://www.koott.in';

function answer(body) {
  return Promise.resolve({ ok: true, json: () => Promise.resolve(body) });
}

describe('sitemap', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    delete global.fetch;
  });

  function withIndexing() {
    process.env.NEXT_PUBLIC_ALLOW_INDEXING = 'true';
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
    process.env.NEXT_PUBLIC_API_URL = 'http://api.test/api';
    global.fetch = jest.fn((url) => {
      if (String(url).includes('/api/public/psychologists')) {
        return answer({
          data: {
            psychologists: [
              { first_name: 'Irene', last_name: 'Mariam' },
              { first_name: 'Dr. Aswathy', last_name: 'Balan' },
              { first_name: 'Irene', last_name: 'Mariam' },
              { first_name: '', last_name: '' },
            ],
          },
        });
      }
      return answer({ data: [] });
    });
  }

  it('lists nothing while indexing is off (dev and demo)', async () => {
    delete process.env.NEXT_PUBLIC_ALLOW_INDEXING;
    expect(await sitemap()).toEqual([]);
  });

  it('lists therapists at /service-page/<slug>, once each', async () => {
    withIndexing();
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE}/service-page/irene-mariam`);
    expect(urls).toContain(`${SITE}/service-page/dr-aswathy-balan`);
    expect(urls.filter((u) => u.endsWith('/service-page/irene-mariam'))).toHaveLength(1);
    expect(urls.some((u) => u.includes('/online-child-psychologist/'))).toBe(false);
    // The old child list is a 308 to the listing (story 4.1): not submitted.
    expect(urls).not.toContain(`${SITE}/online-child-psychologist`);
    expect(urls).toContain(`${SITE}/book-malayali-psychologists`);
    expect(urls).not.toContain(`${SITE}/service-page/`);
  });

  it('includes /plans-pricing and koott.in\'s own /event-list, /agreement and /refundpolicy (not their 308s, D6.1), and no dated event', async () => {
    withIndexing();
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE}/plans-pricing`);
    expect(urls).toContain(`${SITE}/event-list`);
    expect(urls).toContain(`${SITE}/agreement`);
    expect(urls).toContain(`${SITE}/refundpolicy`);
    for (const old of ['/events', '/therapy-agreement', '/refund-policy']) expect(urls).not.toContain(`${SITE}${old}`);
    expect(urls.some((u) => /[?&](team|tab)=/.test(u))).toBe(false);
    expect(urls.some((u) => /\/event-details\/.+\d{4}/.test(u))).toBe(false);
    expect(urls.some((u) => /MyKoott-summer-workshops/i.test(u))).toBe(false);
  });

  // Story 5.1: a CMS row with the name of a public assessment has no page of its own (the
  // fixed folder wins), and that page is noindex.
  it('leaves the three public assessments out, whatever the CMS has', async () => {
    withIndexing();
    const others = global.fetch;
    const rows = ['adhd-assessment', 'big-five', 'dass-21', 'kalyana-raman'].map((slug) => ({ slug, status: 'published' }));
    global.fetch = jest.fn((url) => (String(url).includes('/api/assessments') ? answer({ data: { assessments: rows } }) : others(url)));
    const urls = (await sitemap()).map((e) => e.url).filter((u) => u.includes('/assessments/'));
    expect(urls).toEqual([`${SITE}/assessments/adhd-assessment`]);
  });

  it('lists each URL once', async () => {
    withIndexing();
    const urls = (await sitemap()).map((e) => e.url);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

// Story 15.2, R3: every content URL koott.in's sitemap lists, at the page's own
// canonical, read from koott-b's lists (fetch mocked with fixed data).
describe('sitemap content (story 15.2)', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
    delete global.fetch;
  });

  const post = (n) => ({ slug: `post-${n}`, status: 'published', updated_at: '2026-12-05T11:30:02.559+00:00' });
  const POSTS = Array.from({ length: 205 }, (_, i) => post(i + 1));

  function answers({ missing = [], failing = [] } = {}) {
    return (url) => {
      const u = new URL(String(url));
      const p = u.pathname;
      if (failing.some((f) => p === f)) return Promise.reject(new Error('down'));
      if (missing.some((m) => p === m)) {
        return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({ success: false }) });
      }
      if (p === '/api/blogs') {
        const limit = Number(u.searchParams.get('limit'));
        const page = Number(u.searchParams.get('page'));
        const blogs = [...POSTS.slice((page - 1) * limit, page * limit), ...(page === 1 ? [{ slug: 'draft-post', status: 'draft' }] : [])];
        return answer({ success: true, message: 'Blogs retrieved successfully', data: { blogs, pagination: { page, limit, total: POSTS.length, totalPages: Math.ceil(POSTS.length / limit) } } });
      }
      if (p === '/api/careers') {
        return answer({ data: { careers: [
          { slug: 'psychiatrist-—-part-time', status: 'open' },
          { slug: 'seo-executive-intern', status: 'open' },
          { slug: 'old-role', status: 'closed' },
        ], pagination: { page: 1, limit: 100, total: 3, totalPages: 1 } } });
      }
      if (p === '/api/blogs/categories') {
        return answer({ data: { categories: [{ slug: 'adhd' }, { slug: 'sexeducation-with-koott' }] } });
      }
      if (p === '/api/blogs/authors') {
        return answer({ data: { authors: [{ slug: '4e860a11-2ebd-425b-a82d-5d5759d7d67422890' }, { slug: 'kattishs' }] } });
      }
      if (p === '/api/event-pages/public') {
        return answer({ success: true, message: 'OK', data: [
          { slug: 'marital-conflict-workshop-april', status: 'published', canonical_url: null, event: { title: 'x' } },
          { slug: 'MyKoott-summer-workshops-2025', status: 'published', canonical_url: null, event: null },
        ] });
      }
      return answer({ data: [] });
    };
  }

  function setup(opts) {
    process.env.NEXT_PUBLIC_ALLOW_INDEXING = 'true';
    process.env.NEXT_PUBLIC_SITE_URL = SITE;
    process.env.NEXT_PUBLIC_API_URL = 'http://api.test/api';
    global.fetch = jest.fn(answers(opts));
  }
  const urlsOf = async () => (await sitemap()).map((e) => e.url);

  it('lists every published post at koott.in\'s /post/<slug> (D6.1), over more than one page of 200', async () => {
    setup();
    const urls = await urlsOf();
    const posts = urls.filter((u) => u.startsWith(`${SITE}/post/`));
    expect(posts).toHaveLength(205);
    expect(urls).toContain(`${SITE}/post/post-205`);
    expect(urls).not.toContain(`${SITE}/post/draft-post`);
    expect(urls.some((u) => u.startsWith(`${SITE}/blog/`) && !u.includes('/categories/'))).toBe(false);
    const asked = global.fetch.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/api/blogs?'));
    expect(asked).toEqual(['http://api.test/api/blogs?limit=200&page=1', 'http://api.test/api/blogs?limit=200&page=2']);
  });

  it('gives posts their real last-edited date', async () => {
    setup();
    const entry = (await sitemap()).find((e) => e.url === `${SITE}/post/post-1`);
    expect(entry.lastModified).toEqual(new Date('2026-12-05T11:30:02.559Z'));
  });

  it("lists open roles at /jobs/<slug>, percent-encoded as the page's canonical", async () => {
    setup();
    const urls = await urlsOf();
    expect(urls).toContain(`${SITE}/jobs/psychiatrist-%E2%80%94-part-time`);
    expect(urls).toContain(`${SITE}/jobs/seo-executive-intern`);
    expect(urls).not.toContain(`${SITE}/jobs/old-role`);
  });

  it('lists categories, authors and koott.in events at their canonical URLs', async () => {
    setup();
    const urls = await urlsOf();
    expect(urls).toContain(`${SITE}/blog/categories/adhd`);
    expect(urls).toContain(`${SITE}/blog/categories/sexeducation-with-koott`);
    expect(urls).toContain(`${SITE}/members-area/4e860a11-2ebd-425b-a82d-5d5759d7d67422890/profile`);
    expect(urls).toContain(`${SITE}/members-area/kattishs/profile`);
    expect(urls).toContain(`${SITE}/event-details/marital-conflict-workshop-april`);
    expect(urls.some((u) => u.includes('/events/'))).toBe(false);
    expect(urls.some((u) => /MyKoott-summer-workshops/i.test(u))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('leaves out a kind whose endpoint 404s or fails (koott-b without 0042), keeping the rest', async () => {
    setup({ missing: ['/api/blogs/categories', '/api/event-pages/public'], failing: ['/api/blogs/authors'] });
    const urls = await urlsOf();
    expect(urls.some((u) => u.includes('/blog/categories/'))).toBe(false);
    expect(urls.some((u) => u.includes('/members-area/'))).toBe(false);
    expect(urls.some((u) => u.includes('/event-details/'))).toBe(false);
    expect(urls).toContain(`${SITE}/post/post-1`);
    expect(urls).toContain(`${SITE}/jobs/seo-executive-intern`);
    expect(urls).toContain(`${SITE}/plans-pricing`);
  });

  it('still answers when the backend is unreachable', async () => {
    setup();
    global.fetch = jest.fn(() => Promise.reject(new Error('ECONNREFUSED')));
    const urls = await urlsOf();
    expect(urls).toContain(SITE);
    expect(urls.some((u) => u.includes('/post/'))).toBe(false);
  });
});
