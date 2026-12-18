/**
 * Story D6.2 (decision U2): koott.in's blog pages. /blog/page/N, a category's
 * and a tag's /page/N, their sizes (hub 20, lists 3, newest first), the 404 past
 * the end, prev/next; and which posts carry a tag (lib/blog/tags, data/blogTags).
 */
import {
  HUB_PER_PAGE, LIST_PER_PAGE, PER_PAGE, inRange, newestFirst, pageCount, pageOf, pagedHref, parsePathPage, prevNext,
} from '@/lib/blog/page';
import { postHasTag, postsWithTag, resolveTag, tagSlug } from '@/lib/blog/tags';
import { BLOG_TAGS, findBlogTag } from '@/data/blogTags';

describe('page sizes, as koott.in has them', () => {
  test('the hub 20 a page (170 posts → 9 pages, /blog/page/2-9), lists 3', () => {
    expect([HUB_PER_PAGE, PER_PAGE, LIST_PER_PAGE]).toEqual([20, 20, 3]);
    expect(pageCount(170, HUB_PER_PAGE)).toBe(9);
    expect(pageCount(161, HUB_PER_PAGE)).toBe(9);
    expect(pageCount(160, HUB_PER_PAGE)).toBe(8);
  });

  test('live category pages: adhd (4 posts) 2 pages, clinical-psychology-with-koott (16) 6, burnout (7) 3', () => {
    expect(pageCount(4, LIST_PER_PAGE)).toBe(2);
    expect(pageCount(16, LIST_PER_PAGE)).toBe(6);
    expect(pageCount(7, LIST_PER_PAGE)).toBe(3);
  });

  test('pageCount: never below 1, whatever it is given', () => {
    expect(pageCount(0, 3)).toBe(1);
    expect(pageCount(-5, 3)).toBe(1);
    expect(pageCount('x', 3)).toBe(1);
    expect(pageCount(5, 0)).toBe(5);
  });
});

describe('addresses', () => {
  test('pagedHref: page 1 is the bare base, the others /page/N', () => {
    expect(pagedHref('/blog', 1)).toBe('/blog');
    expect(pagedHref('/blog', 2)).toBe('/blog/page/2');
    expect(pagedHref('/blog/categories/adhd', 2)).toBe('/blog/categories/adhd/page/2');
    expect(pagedHref('/blog/tags/adhd', 0)).toBe('/blog/tags/adhd');
  });

  test('parsePathPage: a page number without a leading zero, else null (404)', () => {
    expect(parsePathPage('1')).toBe(1);
    expect(parsePathPage('9')).toBe(9);
    expect(parsePathPage(['12'])).toBe(12);
    for (const bad of [undefined, '', '0', '01', '-2', '1.5', 'abc', '2abc', '9999999']) expect([bad, parsePathPage(bad)]).toEqual([bad, null]);
  });

  test('prevNext: neighbours, none past either end', () => {
    expect(prevNext('/blog', 1, 9)).toEqual({ prev: null, next: '/blog/page/2' });
    expect(prevNext('/blog', 2, 9)).toEqual({ prev: '/blog', next: '/blog/page/3' });
    expect(prevNext('/blog', 9, 9)).toEqual({ prev: '/blog/page/8', next: null });
    expect(prevNext('/blog/tags/adhd', 1, 1)).toEqual({ prev: null, next: null });
  });
});

describe('pageOf: one page of a list, null past the end', () => {
  const items = Array.from({ length: 7 }, (_, i) => i + 1);

  test('slices 3 a page', () => {
    expect(pageOf(items, 1, 3)).toEqual({ items: [1, 2, 3], page: 1, totalPages: 3 });
    expect(pageOf(items, 3, 3)).toEqual({ items: [7], page: 3, totalPages: 3 });
  });

  test('a page past the end, 0 or not a whole number is null (the route answers 404)', () => {
    expect(pageOf(items, 4, 3)).toBeNull();
    expect(pageOf(items, 0, 3)).toBeNull();
    expect(pageOf(items, 1.5, 3)).toBeNull();
  });

  test('an empty list still has its page 1', () => {
    expect(pageOf([], 1, 3)).toEqual({ items: [], page: 1, totalPages: 1 });
    expect(pageOf(null, 2, 3)).toBeNull();
  });

  test('inRange', () => {
    expect(inRange(1, 1)).toBe(true);
    expect(inRange(9, 9)).toBe(true);
    expect(inRange(10, 9)).toBe(false);
  });

  test('newestFirst: published date, else created', () => {
    const rows = [{ slug: 'a', published_at: '2025-01-01' }, { slug: 'b', created_at: '2026-01-01' }, { slug: 'c', published_at: '2026-06-01' }];
    expect([...rows].sort(newestFirst).map((r) => r.slug)).toEqual(['c', 'b', 'a']);
  });
});

describe('tags (lib/blog/tags, data/blogTags)', () => {
  test('the bundle\'s 147 tags, each slug once, each with its live posts', () => {
    expect(BLOG_TAGS).toHaveLength(147);
    expect(new Set(BLOG_TAGS.map((t) => t.slug)).size).toBe(147);
    for (const t of BLOG_TAGS) expect(t.posts.length).toBeGreaterThan(0);
    expect(findBlogTag('adhd')).toMatchObject({ label: 'ADHD' });
    expect(findBlogTag('nope')).toBeNull();
  });

  test('tagSlug: as Wix slugs a label', () => {
    expect(tagSlug("Children's Mental Health")).toBe('children-s-mental-health');
    expect(tagSlug('  ADHD in Women ')).toBe('adhd-in-women');
  });

  test('a post carries a tag by its exact label: Wix tells the two "stress management" tags apart by case', () => {
    const upper = findBlogTag('stress-management');
    const lower = findBlogTag('stress-management-1');
    expect([upper.label, lower.label]).toEqual(['Stress Management', 'stress management']);
    const post = { slug: 'x', tags: ['Stress Management'] };
    expect(postHasTag(post, upper)).toBe(true);
    expect(postHasTag(post, lower)).toBe(false);
  });

  test('or by being one of the live tag\'s posts, when koott-b holds no tags for it', () => {
    const tag = findBlogTag('adhd');
    expect(postHasTag({ slug: tag.posts[0], tags: [] }, tag)).toBe(true);
    expect(postHasTag({ slug: 'unrelated', tags: [] }, tag)).toBe(false);
    expect(postHasTag(null, tag)).toBe(false);
  });

  test('resolveTag: koott.in\'s, else a koott-b label that slugs to it, else null', () => {
    expect(resolveTag('familylife-with-koott').label).toBe('Family Life');
    expect(resolveTag('new-tag', [{ slug: 'p', tags: ['New Tag'] }])).toEqual({ slug: 'new-tag', label: 'New Tag', posts: [] });
    expect(resolveTag('nobody', [{ slug: 'p', tags: ['New Tag'] }])).toBeNull();
    expect(resolveTag('', [])).toBeNull();
  });

  test('postsWithTag: the tagged posts, newest first (live /blog/tags/adhd: 6 posts, 2 pages)', () => {
    const tag = findBlogTag('adhd');
    const posts = [
      { slug: 'old', tags: ['ADHD'], published_at: '2024-01-01' },
      { slug: 'none', tags: ['Grief'], published_at: '2026-01-01' },
      { slug: 'new', tags: ['ADHD'], published_at: '2026-02-01' },
    ];
    expect(postsWithTag(posts, tag).map((p) => p.slug)).toEqual(['new', 'old']);
    expect(tag.posts).toHaveLength(6);
    expect(pageCount(tag.posts.length, LIST_PER_PAGE)).toBe(2);
  });
});
