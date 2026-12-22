/** @jest-environment node */
/**
 * Story D6.2 (decision U2): koott.in's blog pages answer at their own addresses,
 * read through the mock backend in SEO mode (koott.in's recorded 170 posts, 86
 * categories, with their tags), as the SEO check's :5998 answers.
 *   /blog/page/N                      20 a page; 170 posts → 9 pages
 *   /blog/categories/<c>/page/N       3 a page
 *   /blog/tags/<t>[/page/N]           3 a page, noindex
 *   /blog/hashtags/<h>                the two with no equal here (story 8.2)
 * Self canonical; past the end or a bad N a 404; /page/1 a 308 to the base;
 * /blog?page=N a 308 to /blog/page/N.
 */
import { generateMetadata as hubMeta } from '@/app/blog/page';
import { generateMetadata as hubPageMeta } from '@/app/blog/page/[n]/page';
import { generateMetadata as categoryMeta } from '@/app/blog/categories/[slug]/page';
import { generateMetadata as categoryPageMeta } from '@/app/blog/categories/[slug]/page/[n]/page';
import BlogHashtagPage, { generateMetadata as hashtagMeta } from '@/app/blog/hashtags/[tag]/page';
import BlogTagPage, { generateMetadata as tagMeta } from '@/app/blog/tags/[slug]/page';
import { generateMetadata as tagPageMeta } from '@/app/blog/tags/[slug]/page/[n]/page';
import { LIST_PER_PAGE, pageCount } from '@/lib/blog/page';
import { createMockApi } from '../../../../e2e/support/mock/api.mjs';
import { seoCategory } from '../../../../e2e/support/mock/fixtures/seoContent.mjs';

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const realFetch = global.fetch;
beforeEach(() => {
  const api = createMockApi({ mode: 'seo' });
  global.fetch = jest.fn(async (url) => {
    const out = api.handle({ method: 'GET', url: String(url) });
    return json(out.status, out.body);
  });
});
afterEach(() => { global.fetch = realFetch; });

const NOT_FOUND = expect.objectContaining({ digest: expect.stringMatching(/;404$/) });
const MOVED = (to) => expect.objectContaining({ digest: expect.stringContaining(`;${to};308;`) });
const params = (p) => ({ params: Promise.resolve(p) });
const search = (sp) => ({ searchParams: Promise.resolve(sp) });

describe('/blog/page/N', () => {
  test.each(['2', '5', '9'])('page %s: live title, self canonical', async (n) => {
    const m = await hubPageMeta(params({ n }));
    expect(m.alternates.canonical).toBe(`/blog/page/${n}`);
    expect(m.title.absolute).toMatch(/^Blog \| കൂട്ടക്ഷരങ്ങൾ/);
  });

  test('past the end (page 10 of 9), 0, 01 or a word: 404', async () => {
    for (const n of ['10', '0', '01', 'abc']) await expect(hubPageMeta(params({ n }))).rejects.toEqual(NOT_FOUND);
  });

  test('/blog/page/1 moves to /blog', async () => {
    await expect(hubPageMeta(params({ n: '1' }))).rejects.toEqual(MOVED('/blog'));
  });

  test('/blog is page 1 at its own address; the old ?page=N moves to /blog/page/N', async () => {
    expect((await hubMeta(search({}))).alternates.canonical).toBe('/blog');
    await expect(hubMeta(search({ page: '3' }))).rejects.toEqual(MOVED('/blog/page/3'));
    await expect(hubMeta(search({ page: 'abc' }))).rejects.toEqual(MOVED('/blog'));
  });
});

describe('/blog/categories/<c>/page/N', () => {
  const slug = 'clinical-psychology-with-koott';
  const last = pageCount(seoCategory(slug).posts.length, LIST_PER_PAGE);

  test('the category has more than one page of 3', () => {
    expect(last).toBeGreaterThan(1);
  });

  test('page 1 at the bare address, page N at /page/N, each with the category\'s live title', async () => {
    const first = await categoryMeta(params({ slug }));
    expect(first.alternates.canonical).toBe(`/blog/categories/${slug}`);
    const m = await categoryPageMeta(params({ slug, n: String(last) }));
    expect(m.alternates.canonical).toBe(`/blog/categories/${slug}/page/${last}`);
    expect(m.title).toEqual(first.title);
  });

  test('past the end, an unknown category or a bad N: 404; /page/1 moves to the category', async () => {
    await expect(categoryPageMeta(params({ slug, n: String(last + 1) }))).rejects.toEqual(NOT_FOUND);
    await expect(categoryPageMeta(params({ slug: 'zzz-none', n: '2' }))).rejects.toEqual(NOT_FOUND);
    await expect(categoryPageMeta(params({ slug, n: 'x' }))).rejects.toEqual(NOT_FOUND);
    await expect(categoryPageMeta(params({ slug, n: '1' }))).rejects.toEqual(MOVED(`/blog/categories/${slug}`));
  });
});

test('/blog/categories/adhd/page/2 answers (D8: the 170-post fixture has koott.in\'s 4 ADHD posts)', async () => {
  expect(seoCategory('adhd').posts).toHaveLength(4);
  const m = await categoryPageMeta(params({ slug: 'adhd', n: '2' }));
  expect(m.alternates.canonical).toBe('/blog/categories/adhd/page/2');
  await expect(categoryPageMeta(params({ slug: 'adhd', n: '3' }))).rejects.toEqual(NOT_FOUND);
});

describe('/blog/tags/<t>', () => {
  test('a live tag: "<label> | Koott", noindex, self canonical', async () => {
    const m = await tagMeta(params({ slug: 'adhd' }));
    expect(m.title).toEqual({ absolute: 'ADHD | Koott' });
    expect(m.alternates.canonical).toBe('/blog/tags/adhd');
    expect(m.robots).toMatchObject({ index: false });
  });

  test('a tag koott.in has its own search words for shows them; its heading stays the label (story 8.2)', async () => {
    const m = await tagMeta(params({ slug: 'familylife-with-koott' }));
    expect(m.title).toEqual({ absolute: 'Exploring Family Life: Tips and Insights | Koott' });
    expect(m.description).toMatch(/^Discover helpful tips and insights on family life/);
    expect((await BlogTagPage(params({ slug: 'familylife-with-koott' }))).props.label).toBe('Family Life');
  });

  test('the "-1" twin of a tag', async () => {
    expect((await tagMeta(params({ slug: 'stress-management-1' }))).title).toEqual({ absolute: 'stress management | Koott' });
  });

  test('its numbered pages; past the end, an unknown tag or a bad N: 404', async () => {
    const m = await tagPageMeta(params({ slug: 'mental-health-with-koott', n: '2' }));
    expect(m.alternates.canonical).toBe('/blog/tags/mental-health-with-koott/page/2');
    expect(m.robots).toMatchObject({ index: false });
    await expect(tagPageMeta(params({ slug: 'adhd', n: '99' }))).rejects.toEqual(NOT_FOUND);
    await expect(tagMeta(params({ slug: 'no-such-tag' }))).rejects.toEqual(NOT_FOUND);
    await expect(tagPageMeta(params({ slug: 'adhd', n: '1' }))).rejects.toEqual(MOVED('/blog/tags/adhd'));
  });
});

describe('/blog/hashtags/<h> (story 8.2)', () => {
  test.each(['MentalHealthMatters', 'mentalhealthmatters'])('#%s as koott.in has it: the title, no description, noindex, and its three posts in order', async (tag) => {
    const m = await hashtagMeta(params({ tag }));
    expect(m.title).toEqual({ absolute: `#${tag}` });
    expect(m.description).toBeUndefined();
    expect(m.alternates.canonical).toBe(`/blog/hashtags/${tag}`);
    expect(m.robots).toMatchObject({ index: false });
    const { label, list } = (await BlogHashtagPage(params({ tag }))).props;
    expect(label).toBe(`#${tag}`);
    expect(list).toMatchObject({ page: 1, totalPages: 1 });
    expect(list.items.map((p) => p.slug)).toEqual(['visiting-a-counselor-vs-psychotherapist', 'needofsexeducationandimpactofnosexeducation', 'kerala-mental-health']);
  });

  test('any other hashtag is a 404', async () => {
    for (const tag of ['Mentalhealthmatters', 'nothing', 'constructor']) await expect(hashtagMeta(params({ tag }))).rejects.toEqual(NOT_FOUND);
  });
});
