const mockFetch = jest.fn();
jest.mock('../../../../lib/staffApi.js', () => ({ staffFetch: (...a) => mockFetch(...a) }));

import {
  BLOGS_LIMIT,
  blogConfirmText,
  blogCounts,
  blogEditPath,
  blogNewPath,
  blogPublicPath,
  blogsApi,
  fetchBlogs,
  filterBlogs,
  findBlog,
  statusOf,
} from '../blogsData';
import { formatDay, joinList, listParam, matchesText } from '../../cms/cmsFormat';

const BLOGS = [
  { id: 1, slug: 'calm-kids', title: 'Calm kids', excerpt: 'Breathing games', author_name: 'Asha', status: 'published' },
  { id: 2, slug: 'sleep', title: 'Sleep and teens', excerpt: '', author_name: 'Ravi', status: 'draft' },
  { id: 3, slug: 'old', title: 'Old news', excerpt: null, author_name: null, status: 'archived' },
];

beforeEach(() => mockFetch.mockReset());

describe('filterBlogs', () => {
  it('keeps everything without filters', () => {
    expect(filterBlogs(BLOGS, {})).toHaveLength(3);
    expect(filterBlogs(null)).toEqual([]);
  });

  it('filters by status, as a list or a comma string', () => {
    expect(filterBlogs(BLOGS, { status: ['draft'] }).map((b) => b.id)).toEqual([2]);
    expect(filterBlogs(BLOGS, { status: 'published,archived' }).map((b) => b.id)).toEqual([1, 3]);
  });

  it('searches title, excerpt, author and slug, any case', () => {
    expect(filterBlogs(BLOGS, { q: 'BREATHING' }).map((b) => b.id)).toEqual([1]);
    expect(filterBlogs(BLOGS, { q: 'ravi' }).map((b) => b.id)).toEqual([2]);
    expect(filterBlogs(BLOGS, { q: '  old ' }).map((b) => b.id)).toEqual([3]);
    expect(filterBlogs(BLOGS, { q: 'sleep', status: 'published' })).toEqual([]);
  });
});

describe('blog helpers', () => {
  it('counts by status', () => {
    expect(blogCounts(BLOGS)).toEqual({ total: 3, published: 1, draft: 1, archived: 1 });
    expect(blogCounts(undefined)).toEqual({ total: 0, published: 0, draft: 0, archived: 0 });
  });

  it('finds by id as string or number', () => {
    expect(findBlog(BLOGS, '2')?.title).toBe('Sleep and teens');
    expect(findBlog(BLOGS, null)).toBeNull();
    expect(findBlog(BLOGS, 9)).toBeNull();
  });

  it('builds the public and editor paths under the dashboard base', () => {
    expect(blogPublicPath(BLOGS[0])).toBe('/blogs/calm-kids');
    expect(blogPublicPath({ id: 4 })).toBeNull();
    expect(blogEditPath('/marketing', BLOGS[1])).toBe('/marketing/blogs/2/edit');
    expect(blogNewPath('/admin')).toBe('/admin/blogs/new');
  });

  it('asks for the title, else the slug, in the typed confirm', () => {
    expect(blogConfirmText(BLOGS[0])).toBe('Calm kids');
    expect(blogConfirmText({ title: '  ', slug: 'x-y' })).toBe('x-y');
    expect(blogConfirmText(null)).toBe('');
  });

  it('labels unknown statuses plainly', () => {
    expect(statusOf('published')).toMatchObject({ label: 'Published', color: 'lime' });
    expect(statusOf('scheduled')).toMatchObject({ label: 'scheduled', color: 'neutral' });
    expect(statusOf(undefined).label).toBe('Unknown');
  });
});

describe('fetchBlogs / blogsApi', () => {
  it('asks for every status, up to the server cap, and reads the total', async () => {
    mockFetch.mockResolvedValue({ blogs: BLOGS, pagination: { total: 250 } });
    await expect(fetchBlogs()).resolves.toEqual({ blogs: BLOGS, total: 250 });
    expect(mockFetch).toHaveBeenCalledWith('/blogs/admin', { query: { status: 'all', limit: BLOGS_LIMIT } });
  });

  it('never reports fewer than it loaded, and copes with an empty answer', async () => {
    mockFetch.mockResolvedValueOnce({ blogs: BLOGS, pagination: { total: 1 } });
    await expect(fetchBlogs()).resolves.toEqual({ blogs: BLOGS, total: 3 });
    mockFetch.mockResolvedValueOnce({});
    await expect(fetchBlogs()).resolves.toEqual({ blogs: [], total: 0 });
  });

  it('deletes by id', async () => {
    mockFetch.mockResolvedValue({});
    await blogsApi.remove('a/b');
    expect(mockFetch).toHaveBeenCalledWith('/blogs/admin/a%2Fb', { method: 'DELETE' });
  });
});

describe('cmsFormat', () => {
  it('formats a day in IST, or nothing', () => {
    expect(formatDay('2026-12-02T20:00:00Z')).toBe('3 Dec 2026');
    expect(formatDay('')).toBe('');
    expect(formatDay('not a date')).toBe('');
  });

  it('joins lists and reads multi params', () => {
    expect(joinList(['a', '', 'b'])).toBe('a, b');
    expect(joinList('x')).toBe('x');
    expect(joinList(null)).toBe('');
    expect(listParam('a,b')).toEqual(['a', 'b']);
    expect(listParam(undefined)).toEqual([]);
  });

  it('matches text across fields', () => {
    expect(matchesText('', 'x')).toBe(true);
    expect(matchesText('cd', 'ab', null, 'CD')).toBe(true);
    expect(matchesText('zz', 'ab')).toBe(false);
  });
});
