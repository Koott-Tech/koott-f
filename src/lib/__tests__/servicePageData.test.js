jest.mock('../listingTherapists', () => ({ getListingTherapists: jest.fn() }));
jest.mock('../api/public', () => ({ publicApi: { blogs: { list: jest.fn() } } }));

import { getListingTherapists } from '../listingTherapists';
import { publicApi } from '../api/public';
import { getServicePageData, postsOf, therapistsOf } from '../servicePageData';

const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
const order = [{ id: 'c', nextAvailableAt: '2026-12-19T04:30:00Z', slotsOnDay: 2 }, { id: 'a' }];

beforeEach(() => jest.resetAllMocks());

describe('servicePageData (story 7.1)', () => {
  test('therapists in booking order, the first three, with their next free time', () => {
    expect(therapistsOf({ list: rows, order })).toEqual([
      { row: { id: 'c' }, nextAt: '2026-12-19T04:30:00Z', slotsOnDay: 2 },
      { row: { id: 'a' }, nextAt: null, slotsOnDay: null },
      { row: { id: 'b' }, nextAt: null, slotsOnDay: null },
    ]);
  });

  test('no order keeps the list order; no list is null', () => {
    expect(therapistsOf({ list: rows, order: null }).map((t) => t.row.id)).toEqual(['a', 'b', 'c']);
    expect(therapistsOf({ list: null, order })).toBeNull();
    expect(therapistsOf({ list: [], order })).toBeNull();
  });

  test('posts: the blog list → teaser rows; nothing usable is null', () => {
    expect(postsOf({ data: { blogs: [{ slug: 's', title: 'T', featured_image_url: 'https://x/y.jpg' }, { slug: '', title: 'no slug' }] } }))
      .toEqual([{ title: 'T', href: '/post/s', image: 'https://x/y.jpg' }]);
    expect(postsOf({ data: { blogs: [] } })).toBeNull();
    expect(postsOf(null)).toBeNull();
  });

  test('both reads succeed', async () => {
    getListingTherapists.mockResolvedValue({ list: rows, order });
    publicApi.blogs.list.mockResolvedValue({ data: { blogs: [{ slug: 's', title: 'T' }] } });
    const out = await getServicePageData();
    expect(out.therapists).toHaveLength(3);
    expect(out.posts).toEqual([{ title: 'T', href: '/post/s', image: null }]);
    expect(publicApi.blogs.list).toHaveBeenCalledWith(expect.objectContaining({ limit: 3, revalidate: 300 }));
  });

  test('a failed read is null on its own; the other still loads', async () => {
    getListingTherapists.mockRejectedValue(new Error('down'));
    publicApi.blogs.list.mockResolvedValue({ data: { blogs: [{ slug: 's', title: 'T' }] } });
    expect(await getServicePageData()).toEqual({ therapists: null, posts: [{ title: 'T', href: '/post/s', image: null }] });

    getListingTherapists.mockResolvedValue({ list: rows, order: null });
    publicApi.blogs.list.mockRejectedValue(new Error('down'));
    const out = await getServicePageData();
    expect(out.posts).toBeNull();
    expect(out.therapists).toHaveLength(3);
  });

  test('posts: false skips the blog read', async () => {
    getListingTherapists.mockResolvedValue({ list: null, order: null });
    expect(await getServicePageData({ posts: false })).toEqual({ therapists: null, posts: null });
    expect(publicApi.blogs.list).not.toHaveBeenCalled();
  });
});
