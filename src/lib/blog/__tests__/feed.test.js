/** @jest-environment node */
/**
 * /blog-feed.xml (story 8.2) against koott.in's own feed, saved on 23 December 2026
 * (e2e/seo/fixtures/live-blog-feed.xml): the same posts, order, fields and headers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { GET } from '@/app/blog-feed.xml/route';
import { feedXml } from '@/lib/blog/feed';
import { newestFirst } from '@/lib/blog/page';
import { createMockApi } from '../../../../e2e/support/mock/api.mjs';

const ROOT = path.resolve(__dirname, '../../../..');
const LIVE = fs.readFileSync(path.join(ROOT, 'e2e/seo/fixtures/live-blog-feed.xml'), 'utf8');
const CONTENT = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/seo/fixtures/content.json'), 'utf8'));
/** The items, less two things koott-b's backup tidies: a no-break space, and the order of a post's categories. */
const items = (xml) => (xml.match(/<item>.*?<\/item>/gs) || []).map((i) => i.replace(/\u00a0/g, ' ')
  .replace(/(<category>.*<\/category>)/, (all) => all.split(/(?<=<\/category>)/).sort().join('')));
const head = (xml) => xml.slice(0, xml.indexOf('<item>')).replace(/<(generator|lastBuildDate)>.*?<\/\1>/g, '<$1/>');
/** Covers are our own copies now (story 8.3): the same made-up own address for a cover's file, in our posts and in koott.in's feed. */
const ownCover = (url) => `/api/images/blog-images/${url.match(/\/media\/([^/~]+)/)[1]}.png`;
const withOwnCovers = (xml) => xml.replace(/<enclosure url="(https:\/\/static\.wixstatic\.com[^"]+)"/g, (_, url) => `<enclosure url="https://www.koott.in${ownCover(url)}"`);
const guidOf = Object.fromEntries(items(LIVE).map((i) => [i.match(/\/post\/([^<]+)</)[1], i.match(/<guid[^>]*>([^<]+)</)[1]]));
const withoutGuid = (i) => i.replace(/<guid.*?<\/guid>/, '');

const realFetch = global.fetch;
afterEach(() => { global.fetch = realFetch; });

test('the same feed as koott.in, word for word, once koott-b gives each post its Wix id', () => {
  const newestThen = new Date(LIVE.match(/<pubDate>(.*?)</)[1]).getTime() + 1000;
  const posts = CONTENT.posts.filter((p) => new Date(p.published_at) < newestThen).sort(newestFirst).slice(0, 25).map((p) => ({ ...p, wix_post_id: guidOf[p.slug], featured_image_url: p.featured_image_url && ownCover(p.featured_image_url) }));
  const ours = feedXml(posts, { site: 'https://www.koott.in' });
  expect(items(ours)).toHaveLength(20);
  expect(items(ours)).toEqual(items(withOwnCovers(LIVE)));
  expect(head(ours)).toBe(head(LIVE));
});

test('a post\'s guid: its Wix id; its own address when it was written after the move; none when an old post\'s id is not known', () => {
  const guid = (more) => feedXml([{ slug: 'a-b', title: 'A', published_at: '2026-12-17T11:30:03Z', ...more }], { site: 'https://www.koott.in' }).match(/<guid.*<\/guid>/)?.[0];
  expect(guid({ wix_post_id: '6942a1' })).toBe('<guid isPermaLink="false">6942a1</guid>');
  expect(guid({ wix_post_id: null, published_at: '2027-01-04T09:00:00Z' })).toBe('<guid isPermaLink="true">https://www.koott.in/post/a-b</guid>');
  expect(guid({ published_at: '2027-01-04T09:00:00Z' })).toBeUndefined(); // koott-b does not say
  expect(guid({ wix_post_id: null })).toBeUndefined(); // koott.in had this one: its id was not loaded
});

test('a database whose Wix ids were never loaded sends no old post out with a new id', () => {
  const posts = CONTENT.posts.map((p) => ({ ...p, wix_post_id: null })).sort(newestFirst);
  expect(items(feedXml(posts, { site: 'https://www.koott.in' }))).toHaveLength(20);
  expect(feedXml(posts, { site: 'https://www.koott.in' })).not.toContain('<guid');
});

test('a post\'s own words cannot break the feed, and a cover keeps its address', () => {
  const xml = feedXml([{ slug: 'a', title: 'a ]]> <b> & c', excerpt: null, author_name: 'A & B', categories: null, published_at: '2026-12-17T11:30:03Z', featured_image_url: '/covers/a.webp?v=1&w=2' }], { site: 'https://www.koott.in' });
  expect(xml).toContain('<title><![CDATA[a ]]]]><![CDATA[> <b> & c]]></title>');
  expect(xml).toContain('<dc:creator>A &amp; B</dc:creator>');
  expect(xml).toContain('<enclosure url="https://www.koott.in/covers/a.webp?v=1&amp;w=2" length="0" type="image/webp"/>');
});

test('GET /blog-feed.xml: the blog\'s own posts, koott.in\'s content type; a 503 when koott-b cannot be asked', async () => {
  const api = createMockApi({ mode: 'seo' });
  global.fetch = jest.fn(async (url) => {
    const out = api.handle({ method: 'GET', url: String(url) });
    const body = JSON.parse(JSON.stringify(out.body), (key, v) => (key === 'featured_image_url' && v ? ownCover(v) : v));
    return { ok: out.status < 300, status: out.status, json: async () => body };
  });
  const res = await GET();
  expect([res.status, res.headers.get('content-type')]).toEqual([200, 'text/xml; charset=UTF-8']);
  expect(items(await res.text()).map(withoutGuid).slice(0, 20)).toEqual(items(withOwnCovers(LIVE)).map(withoutGuid));

  jest.spyOn(console, 'error').mockImplementation(() => {});
  global.fetch = jest.fn().mockRejectedValue(new Error('down'));
  expect((await GET()).status).toBe(503);
  console.error.mockRestore();
});
