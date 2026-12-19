jest.mock('../listingTherapists', () => ({ getListingTherapists: jest.fn() }));
jest.mock('../api/public', () => ({ publicApi: { blogs: { list: jest.fn() } } }));

import { getListingTherapists } from '../listingTherapists';
import { publicApi } from '../api/public';
import {
  concernKeys, concernTherapistsOf, getServicePageData, postsOf, rowMatchesConcern, therapistsOf,
} from '../servicePageData';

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
      .toEqual([{ title: 'T', href: '/post/s', image: '/design/home6/articles/calm.webp' }]);
    expect(postsOf({ data: { blogs: [] } })).toBeNull();
    expect(postsOf(null)).toBeNull();
  });

  test('both reads succeed', async () => {
    getListingTherapists.mockResolvedValue({ list: rows, order });
    publicApi.blogs.list.mockResolvedValue({ data: { blogs: [{ slug: 's', title: 'T' }] } });
    const out = await getServicePageData();
    // D6.3: the 18 Dec frames draw four cards.
    expect(out.therapists).toHaveLength(4);
    expect(out.posts).toEqual([{ title: 'T', href: '/post/s', image: '/design/home6/articles/calm.webp' }]);
    expect(publicApi.blogs.list).toHaveBeenCalledWith(expect.objectContaining({ limit: 3, revalidate: 300 }));
  });

  test('a failed read is null on its own; the other still loads', async () => {
    getListingTherapists.mockRejectedValue(new Error('down'));
    publicApi.blogs.list.mockResolvedValue({ data: { blogs: [{ slug: 's', title: 'T' }] } });
    expect(await getServicePageData()).toEqual({ therapists: null, posts: [{ title: 'T', href: '/post/s', image: '/design/home6/articles/calm.webp' }] });

    getListingTherapists.mockResolvedValue({ list: rows, order: null });
    publicApi.blogs.list.mockRejectedValue(new Error('down'));
    const out = await getServicePageData();
    expect(out.posts).toBeNull();
    expect(out.therapists).toHaveLength(4);
  });

  test('posts: false skips the blog read', async () => {
    getListingTherapists.mockResolvedValue({ list: null, order: null });
    expect(await getServicePageData({ posts: false })).toEqual({ therapists: null, posts: null });
    expect(publicApi.blogs.list).not.toHaveBeenCalled();
  });
});

describe('condition pages: therapists for the page\'s concern (D6.3)', () => {
  const vocab = {
    expertise: [
      { value: 'Anxiety_disorders', label: 'Anxiety disorders', conditions: ['anxiety', 'panic attack'] },
      { value: 'trauma', label: 'Trauma', conditions: ['trauma', 'ptsd'] },
      { value: 'Depression', label: 'Depression' },
    ],
  };
  const list = [
    { id: 'a', expertise: ['Depression'] },
    { id: 'b', expertise: ['anxiety disorders', 'Trauma'] },
    { id: 'c', expertise: 'trauma, Depression' },
    { id: 'd', expertise: ['Anxiety_disorders'] },
    { id: 'e', expertise: null },
  ];
  const order = [{ id: 'd', nextAvailableAt: '2026-12-19T04:30:00Z' }, { id: 'b' }];

  test('the concern\'s keys: itself plus every expertise row listing it', () => {
    expect([...concernKeys('anxiety-treatment', vocab.expertise)].sort()).toEqual(['anxiety', 'anxiety disorders']);
    expect([...concernKeys('counselling-for-trauma', vocab.expertise)].sort()).toEqual(['trauma']);
    expect(concernKeys('', vocab.expertise).size).toBe(0);
    expect(concernKeys('anxiety-treatment', null).has('anxiety')).toBe(true);
  });

  test('a row matches on its Concerns, an array or a comma list', () => {
    const keys = concernKeys('counselling-for-trauma', vocab.expertise);
    expect(rowMatchesConcern(list[1], keys)).toBe(true);
    expect(rowMatchesConcern(list[2], keys)).toBe(true);
    expect(rowMatchesConcern(list[0], keys)).toBe(false);
    expect(rowMatchesConcern(list[4], keys)).toBe(false);
  });

  test('only the matching therapists, in booking order, at most four', () => {
    expect(concernTherapistsOf({ list, order, vocab }, 'anxiety-treatment').map((t) => t.row.id)).toEqual(['d', 'b']);
    expect(concernTherapistsOf({ list, order, vocab }, 'counselling-for-trauma').map((t) => t.row.id)).toEqual(['b', 'c']);
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `t${i}`, expertise: ['Depression'] }));
    expect(concernTherapistsOf({ list: many, order: null, vocab }, 'depression-treatment')).toHaveLength(4);
  });

  test('no match, or no concern, keeps the booking order unfiltered; no list is null', () => {
    expect(concernTherapistsOf({ list, order, vocab }, 'vaginismus').map((t) => t.row.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(concernTherapistsOf({ list, order, vocab }, null).map((t) => t.row.id)).toEqual(['d', 'b', 'a', 'c']);
    expect(concernTherapistsOf({ list: null, order, vocab }, 'anxiety-treatment')).toBeNull();
  });

  test('getServicePageData filters by the concern it is given', async () => {
    getListingTherapists.mockResolvedValue({ list, order, vocab });
    publicApi.blogs.list.mockResolvedValue(null);
    const out = await getServicePageData({ concern: 'anxiety-treatment' });
    expect(out.therapists.map((t) => t.row.id)).toEqual(['d', 'b']);
  });
});
