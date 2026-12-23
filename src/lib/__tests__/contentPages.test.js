// Story 15.2: koott.in's posts, categories, authors, events and jobs are served
// with their live title, description and structured data; a backend without
// migration 0042 or one that is down never breaks or caches a page.
import { ApiError } from '@/lib/api/errors';
import { publicApi } from '@/lib/api/public';
import { decodeSlug } from '@/lib/decodeSlug';
import { jobMetadata, loadJob } from '@/lib/careerSeo';
import { authorProfileJsonLd, blogPostingJsonLd, eventJsonLd, SITE_URL } from '@/lib/seo';
import { cmsFromWixEvent, mergeWorkshopEventCms } from '@/data/workshopEventPageCms';
import { generateMetadata as categoryMetadata } from '@/app/blog/categories/[slug]/page';
import { generateMetadata as memberMetadata } from '@/app/members-area/[id]/profile/page';
import { generateMetadata as postMetadata } from '@/app/post/[slug]/page';

import { createMockApi } from '../../../e2e/support/mock/api.mjs';
import { blogList } from '../../../e2e/support/mock/fixtures/site.mjs';
import { seoContent } from '../../../e2e/support/mock/fixtures/seoContent.mjs';
import baselineFile from '../../../e2e/seo/baseline.json';

const json = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

/** fetch answered by the mock backend in `mode` (as the SEO check's :5998 does). */
function mockFetch(mode) {
  const api = createMockApi({ mode });
  return jest.fn(async (url) => {
    const out = api.handle({ method: 'GET', url: String(url) });
    return json(out.status, out.body);
  });
}

const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; });

/** next/navigation's notFound() throws an error whose digest names the 404. */
const NOT_FOUND = expect.objectContaining({ digest: expect.stringMatching(/;404$/) });

const getContent = () => publicApi.pages.blogPost('x');

describe('/post/<slug> typed with capitals (story 8.2)', () => {
  const meta = (slug) => postMetadata({ params: Promise.resolve({ slug }) });
  it('answers one 308 to the post, as koott.in does, and a 404 when there is no such post', async () => {
    global.fetch = mockFetch('seo');
    await expect(meta('ABUSE')).rejects.toEqual(expect.objectContaining({ digest: expect.stringContaining(';/post/abuse;308;') }));
    await expect(meta('No-Such-Post')).rejects.toEqual(NOT_FOUND);
    await expect(meta('no-such-post')).rejects.toEqual(NOT_FOUND);
    expect((await meta('abuse')).alternates.canonical).toBe('/post/abuse');
  });
});

describe('content reads (lib/api/public pages)', () => {
  it('gives data on 200, null on 404 or success:false', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(json(200, { success: true, data: { slug: 'a' } }))
      .mockResolvedValueOnce(json(404, { success: false, message: 'Not found' }))
      .mockResolvedValueOnce(json(200, { success: false, message: 'nope' }));
    await expect(getContent('/x')).resolves.toEqual({ slug: 'a' });
    await expect(getContent('/x')).resolves.toBeNull();
    await expect(getContent('/x')).resolves.toBeNull();
  });

  it('throws ApiError content_unavailable (with the status; 0 = no answer) on 5xx, no answer or not JSON', async () => {
    const answers = jest.fn()
      .mockResolvedValueOnce(json(503, {}))
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => { throw new SyntaxError('x'); } });
    // As fetch: a call whose signal has ended is not sent (lib/api/request asks Next's own copy so).
    global.fetch = jest.fn((url, init) => (init.signal?.aborted ? Promise.reject(init.signal.reason) : answers(url, init)));
    await expect(getContent('/x')).rejects.toMatchObject({ name: 'ApiError', code: 'content_unavailable', status: 503 });
    await expect(getContent('/x')).rejects.toMatchObject({ name: 'ApiError', code: 'content_unavailable', status: 0 });
    await expect(getContent('/x')).rejects.toBeInstanceOf(ApiError);
  });

  it('decodes a slug once', () => {
    expect(decodeSlug('psychiatrist-%E2%80%94-part-time')).toBe('psychiatrist-—-part-time');
    expect(decodeSlug('psychiatrist-—-part-time')).toBe('psychiatrist-—-part-time');
    expect(decodeSlug('100%')).toBe('100%');
  });
});

describe('the recorded content (e2e/seo/fixtures/content.json)', () => {
  const baseline = baselineFile.urls;
  const content = seoContent();
  const last = (u, i) => decodeURIComponent(u.split('/').filter(Boolean)[i]);

  it('holds every baseline post, category, member, event and job', () => {
    const missing = baseline.filter((e) => {
      if (e.kind === 'post') return !content.postBySlug.has(last(e.url, 1));
      if (e.kind === 'category') return !content.categoryBySlug.has(last(e.url, 2));
      if (e.kind === 'member') return !content.authorBySlug.has(last(e.url, 1));
      if (e.kind === 'event') return !content.eventBySlug.has(last(e.url, 1));
      if (e.kind === 'job') return !content.jobBySlug.has(last(e.url, 1));
      return false;
    });
    expect(missing.map((e) => e.url)).toEqual([]);
    // D8: rebuilt from the 170-post bundle (D0.3 recapture): 4 posts and 3 authors more than the
    // 10 Dec capture (166 / 31); the baseline's own 165 posts and 25 authors are all still here.
    // Story 8.2: the therapists of koott-b's backup too, the 34 of 8 December and Madhuri Anil Pawar.
    // The 35th author is linked from the blog's category pages and is not in the live sitemap.
    expect(content.counts).toEqual({ posts: 170, categories: 86, authors: 35, events: 3, jobs: 9, therapists: 35 });
  });

  it('is served in the SEO modes; without a mode behind the blog, event and job fixtures (stories 6.2, 6.3)', () => {
    const seo = createMockApi({ mode: 'seo' });
    const no0041 = createMockApi({ mode: 'seo-no-0041' });
    const plain = createMockApi();
    const url = '/api/blogs/slug/adult-adhd-test';
    expect(seo.handle({ url }).status).toBe(200);
    expect(no0041.handle({ url }).status).toBe(200);
    // The journeys' mock: story 6.2's posts first, then the recorded ones (the E6 parity journey);
    // since story 6.3 the same for events and jobs (the journeys' own first, then koott.in's).
    expect(plain.handle({ url }).status).toBe(200);
    expect(plain.handle({ url: '/api/blogs/slug/anxiety-vs-stress-whats-the-difference' }).body.data.verified_by.name).toBe('Dr. Aswathy Usha Raman');
    expect(seo.handle({ url: '/api/blogs/slug/anxiety-vs-stress-whats-the-difference' }).status).toBe(404);
    expect(plain.handle({ url: '/api/event-pages/public/marital-conflict-workshop-april' }).status).toBe(200);
    expect(plain.handle({ url: '/api/event-pages/public/no-such-event' }).status).toBe(404);
    expect(seo.handle({ url: '/api/blogs?limit=1&editors_pick=true' }).body.data.blogs).toEqual([]);
    expect(seo.handle({ url: '/api/blogs/topics' }).body.data).toEqual({ topics: [] });
    // The gate's /blogs list is unchanged; the SEO modes list the recorded
    // posts a page at a time, as koott-b does (the sitemap reads them).
    expect(plain.handle({ url: '/api/blogs?limit=200' }).body).toEqual({ success: true, data: blogList({ limit: '200' }) });
    const page = (n) => seo.handle({ url: `/api/blogs?limit=100&page=${n}` }).body.data;
    expect(page(1).pagination).toEqual({ page: 1, limit: 100, total: 170, totalPages: 2 });
    expect([...page(1).blogs, ...page(2).blogs].map((b) => b.slug).sort()).toEqual(
      seoContent().posts.filter((p) => p.status === 'published').map((p) => p.slug).sort(),
    );
    expect(no0041.handle({ url: '/api/event-pages/public' }).body.data.map((e) => e.slug)).toHaveLength(3);
  });

  it('answers as koott-b: post with author and category_refs, category and author posts, encoded job slugs', () => {
    const api = createMockApi({ mode: 'seo' });
    const post = api.handle({ url: '/api/blogs/slug/adult-adhd-test' }).body.data;
    expect(post.author).toMatchObject({ slug: '801f9d74-833f-4c8a-8689-a9ef623359b528773', name: 'Sreerag Babu' });
    expect(post.category_refs.map((c) => c.slug)).toEqual(['adhd', 'men-s-mental-health', 'mental-health-1']);
    expect(post).not.toHaveProperty('category_slugs');

    const cat = api.handle({ url: '/api/blogs/categories/adhd' }).body.data;
    // D8: the two new ADHD posts of the 170-post bundle make 4, as koott-b has (so /page/2 answers).
    expect(cat.category).toMatchObject({ slug: 'adhd', label: 'ADHD', seo_title: 'ADHD', post_count: 4 });
    expect(Object.keys(cat.posts[0]).sort()).toHaveLength(14);

    const author = api.handle({ url: '/api/blogs/authors/4e860a11-2ebd-425b-a82d-5d5759d7d67422890' }).body.data;
    expect(author.author.name).toBe('Thejaswini M R');
    expect(author.posts).toHaveLength(3);

    const job = api.handle({ url: '/api/careers/slug/psychiatrist-%E2%80%94-part-time' });
    expect(job.status).toBe(200);
    expect(job.body.data.seo_title).toBe('Psychiatrist — Part-time');
    expect(api.handle({ url: '/api/blogs/authors/nobody' }).status).toBe(404);
  });
});

describe('post pages', () => {
  it('take the live SEO title, and keep working on the post shape before 0042', async () => {
    global.fetch = mockFetch('seo');
    const meta = await postMetadata({ params: Promise.resolve({ slug: 'adult-adhd-test' }) });
    expect(meta.title).toEqual({ absolute: 'Adult ADHD Test: 6-Question ASRS Screener' });
    expect(meta.alternates.canonical).toBe('/post/adult-adhd-test');

    // Before 0042: no author / category_refs / seo_* on the row.
    global.fetch = jest.fn(async () => json(200, { success: true, data: { slug: 'old', title: 'An old post', excerpt: 'About it', author_name: 'Asha' } }));
    const old = await postMetadata({ params: Promise.resolve({ slug: 'old' }) });
    expect(old.title).toEqual({ absolute: 'An old post | Koott' });
    expect(old.description).toBe('About it');
  });

  it('404 for an unknown post, and throw (nothing cached) when the backend fails', async () => {
    global.fetch = jest.fn(async () => json(404, { success: false }));
    await expect(postMetadata({ params: Promise.resolve({ slug: 'zzz-none' }) })).rejects.toEqual(NOT_FOUND);
    global.fetch = jest.fn(async () => json(500, { success: false }));
    await expect(postMetadata({ params: Promise.resolve({ slug: 'adult-adhd-test' }) })).rejects.toMatchObject({ code: 'content_unavailable' });
  });

  it('carry BlogPosting JSON-LD as koott.in has it', () => {
    const post = createMockApi({ mode: 'seo' }).handle({ url: '/api/blogs/slug/adult-adhd-test' }).body.data;
    const ld = blogPostingJsonLd(post, '/post/adult-adhd-test');
    expect(ld['@type']).toBe('BlogPosting');
    expect(ld.headline).toBe(post.seo_title);
    expect(ld.author).toEqual({ '@type': 'Person', name: 'Sreerag Babu', url: `${SITE_URL}/members-area/801f9d74-833f-4c8a-8689-a9ef623359b528773/profile` });
    expect(ld.mainEntityOfPage).toEqual({ '@type': 'ItemPage', '@id': `${SITE_URL}/post/adult-adhd-test`, url: `${SITE_URL}/post/adult-adhd-test` });
    // An author with no profile page: name only.
    expect(blogPostingJsonLd({ title: 'x', author_name: 'Asha' }, '/post/x').author).toEqual({ '@type': 'Person', name: 'Asha' });
  });
});

describe('category pages', () => {
  const meta = (slug) => categoryMetadata({ params: Promise.resolve({ slug }) });

  it('take the live title: the bare label, or the written SEO title', async () => {
    global.fetch = mockFetch('seo');
    expect((await meta('adhd')).title).toEqual({ absolute: 'ADHD' });
    expect((await meta('sexeducation-with-koott')).title).toEqual({ absolute: 'Expert Sex Education Tips | Koott.in Wellness Services' });
  });

  it('have a description only when koott.in has one: none is made up, nor in link previews', async () => {
    global.fetch = mockFetch('seo');
    const none = await meta('adhd');
    expect([none.description, none.openGraph.description, none.twitter.description]).toEqual([undefined, undefined, undefined]);
    const live = await meta('sexeducation-with-koott');
    expect(live.description).toMatch(/\S/);
    expect(live.openGraph.description).toBe(live.description);
  });

  it('use data/blogCategories.js when koott-b has no 0042 (404 or 5xx), and 404 when nothing knows the slug', async () => {
    global.fetch = jest.fn(async () => json(404, { success: false }));
    expect((await meta('adhd')).title).toEqual({ absolute: 'ADHD' });
    global.fetch = jest.fn(async () => json(500, { success: false }));
    expect((await meta('adhd')).alternates.canonical).toBe('/blog/categories/adhd');
    global.fetch = jest.fn(async () => json(404, { success: false }));
    await expect(meta('zzz-none')).rejects.toEqual(NOT_FOUND);
  });

  it('throw when the backend cannot be reached', async () => {
    global.fetch = jest.fn(async () => { throw new Error('ECONNREFUSED'); });
    await expect(meta('adhd')).rejects.toMatchObject({ code: 'content_unavailable' });
  });
});

describe('member pages (/members-area/<id>/profile)', () => {
  const meta = (id) => memberMetadata({ params: Promise.resolve({ id }) });

  it('are the author page, titled "Member Page | Koott" with no description, as live', async () => {
    global.fetch = mockFetch('seo');
    const m = await meta('4e860a11-2ebd-425b-a82d-5d5759d7d67422890');
    expect(m.title).toEqual({ absolute: 'Member Page | Koott' });
    expect(m.description).toBeNull();
    expect(m.alternates.canonical).toBe('/members-area/4e860a11-2ebd-425b-a82d-5d5759d7d67422890/profile');
  });

  it('404 for an unknown author or a koott-b without 0042; throw on an outage', async () => {
    global.fetch = mockFetch('seo');
    await expect(meta('nobody')).rejects.toEqual(NOT_FOUND);
    global.fetch = jest.fn(async () => json(404, { success: false })); // no such endpoint
    await expect(meta('4e860a11-2ebd-425b-a82d-5d5759d7d67422890')).rejects.toEqual(NOT_FOUND);
    global.fetch = jest.fn(async () => json(502, {}));
    await expect(meta('4e860a11-2ebd-425b-a82d-5d5759d7d67422890')).rejects.toMatchObject({ code: 'content_unavailable' });
  });

  it('carry ProfilePage and ImageObject JSON-LD (covers only when there are posts)', () => {
    const { author, posts } = createMockApi({ mode: 'seo' }).handle({ url: '/api/blogs/authors/4e860a11-2ebd-425b-a82d-5d5759d7d67422890' }).body.data;
    const ld = authorProfileJsonLd(author, posts);
    expect(ld['@graph'].map((n) => n['@type'])).toEqual(['ProfilePage', 'ImageObject', 'ImageObject', 'ImageObject']);
    expect(ld['@graph'][0].mainEntity.name).toBe('Thejaswini M R');
    expect(ld['@graph'][0].hasPart).toHaveLength(3);
    expect(authorProfileJsonLd({ slug: 'kattishs', name: 'kattishs' }, [])['@graph'].map((n) => n['@type'])).toEqual(['ProfilePage']);
  });
});

describe('job pages', () => {
  it('open a koott.in job from its encoded or decoded slug, with the live title and description', async () => {
    global.fetch = mockFetch('seo');
    const a = await loadJob('psychiatrist-%E2%80%94-part-time');
    const b = await loadJob('psychiatrist-—-part-time');
    expect(a.slug).toBe('psychiatrist-—-part-time');
    expect(b.id).toBe(a.id);
    const m = jobMetadata(a);
    expect(m.title).toEqual({ absolute: 'Psychiatrist — Part-time' });
    expect(m.description).toBe(a.seo_description);
    expect(m.alternates.canonical).toBe('/jobs/psychiatrist-—-part-time');
  });

  it('fall back to a sample role, else null; throw on an outage', async () => {
    global.fetch = jest.fn(async () => json(404, { success: false }));
    await expect(loadJob('zzz-none')).resolves.toBeNull();
    global.fetch = jest.fn(async () => json(500, {}));
    await expect(loadJob('psychiatrist-—-part-time')).rejects.toMatchObject({ code: 'content_unavailable' });
  });
});

describe('event pages', () => {
  it('render a koott.in event through the imported-event shape, with Event JSON-LD', () => {
    const row = createMockApi({ mode: 'seo' }).handle({ url: '/api/event-pages/public/marital-conflict-workshop-april' }).body.data;
    const cms = cmsFromWixEvent(row.event);
    expect(cms).toMatchObject({ title: 'Marital Conflict Workshop - April', date: '12 April 2025', schedule: '7:00 – 8:00 pm', venue: 'Google Meet' });
    const merged = mergeWorkshopEventCms(cms);
    expect(merged.hero.title).toBe('Marital Conflict Workshop - April');
    expect(merged.speakers.items).toEqual([]);
    expect(merged.whatIsThis.body).toContain('Every relationship faces challenges');
    const ld = eventJsonLd(row.event, '/event-details/marital-conflict-workshop-april');
    expect(ld).toMatchObject({ '@type': 'Event', name: 'Marital Conflict Workshop - April', location: { '@type': 'VirtualLocation', name: 'Google Meet' } });
    expect(cmsFromWixEvent(null)).toBeNull();
  });
});
