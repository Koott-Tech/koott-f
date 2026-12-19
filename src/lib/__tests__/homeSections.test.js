/** @jest-environment node */
import { latestOf, pricesOf, getHomeSections } from '@/lib/homeSections';
import { publicApi } from '@/lib/api/public';
import { postHref } from '@/lib/blog/postHref';

// D2.4: Home's lower sections read koott-b on the server.

describe('pricesOf', () => {
  test('every service key; a positive number or null', () => {
    expect(pricesOf({ data: { currency: 'INR', prices: { individual: 1299, couple: null, psychiatry: 0, child: '900', sexual: 1499 } } })).toEqual({
      individual: 1299, couple: null, psychiatry: null, child: null, sexual: 1499, parenting: null, elderly: null, assessment: null,
    });
    expect(Object.values(pricesOf(null)).every((v) => v === null)).toBe(true);
  });
});

describe('latestOf', () => {
  test('the first posts with a slug and title, card fields only', () => {
    const json = { data: { blogs: [
      { slug: 'a', title: 'A', featured_image_url: 'https://x/a.png', content: 'long' },
      { slug: '', title: 'No slug' },
      { slug: 'b', title: 'B' },
      { slug: 'c', title: 'C' },
      { slug: 'd', title: 'D' },
    ] } };
    expect(latestOf(json)).toEqual([
      { slug: 'a', title: 'A', image: '/design/home6/articles/calm.webp' },
      { slug: 'b', title: 'B', image: '/design/home6/articles/calm.webp' },
      { slug: 'c', title: 'C', image: '/design/home6/articles/calm.webp' },
    ]);
    expect(latestOf(null)).toEqual([]);
  });
});

describe('getHomeSections', () => {
  afterEach(() => jest.restoreAllMocks());
  test('reads both with revalidate; a failure is its empty value', async () => {
    const prices = jest.spyOn(publicApi.services, 'prices').mockRejectedValue(new Error('down'));
    const list = jest.spyOn(publicApi.blogs, 'list').mockResolvedValue({ data: { blogs: [{ slug: 'x', title: 'X' }] } });
    const out = await getHomeSections();
    expect(prices).toHaveBeenCalledWith(expect.objectContaining({ revalidate: 600 }));
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ limit: 3, revalidate: 300 }));
    expect(out.articles).toEqual([{ slug: 'x', title: 'X', image: '/design/home6/articles/calm.webp' }]);
    expect(out.prices.individual).toBeNull();
  });
});

describe('postHref', () => {
  test('the post address, in one place', () => {
    expect(postHref('ocd-self-test')).toBe('/post/ocd-self-test');
    expect(postHref(' a b ')).toBe('/post/a%20b');
    expect(postHref('')).toBeNull();
    expect(postHref(undefined)).toBeNull();
  });
});
