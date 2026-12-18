const mockFetch = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({ staffFetch: (...a) => mockFetch(...a) }));

import {
  EVENT_PAGES_LIMIT,
  EVENT_PAGE_DRAWER_KEY,
  eventPageConfirmText,
  eventPageEditPath,
  eventPageNewPath,
  eventPagePublicPath,
  eventPageTitle,
  eventPagesApi,
  fetchEventPages,
  filterEventPages,
  findEventPage,
  statusOf,
} from '../eventPagesData';

const PAGES = [
  { id: 'e1', slug: 'summer-workshop-2026', status: 'published', seo_title: 'Summer workshop', seo_description: 'Big emotions at home' },
  { id: 'e2', slug: 'parenting-talk', status: 'draft', seo_title: null },
];

beforeEach(() => mockFetch.mockReset());

it('uses the eventPage drawer key', () => {
  expect(EVENT_PAGE_DRAWER_KEY).toBe('eventPage');
});

describe('filterEventPages', () => {
  it('filters by status', () => {
    expect(filterEventPages(PAGES, { status: 'draft' }).map((p) => p.id)).toEqual(['e2']);
    expect(filterEventPages(PAGES, { status: ['published', 'draft'] })).toHaveLength(2);
  });

  it('searches the slug, SEO title and description', () => {
    expect(filterEventPages(PAGES, { q: 'parenting' }).map((p) => p.id)).toEqual(['e2']);
    expect(filterEventPages(PAGES, { q: 'Summer' }).map((p) => p.id)).toEqual(['e1']);
    expect(filterEventPages(PAGES, { q: 'emotions' }).map((p) => p.id)).toEqual(['e1']);
    expect(filterEventPages(null, {})).toEqual([]);
  });
});

describe('event page helpers', () => {
  it('names a page and what the confirm asks for', () => {
    expect(eventPageTitle(PAGES[0])).toBe('Summer workshop');
    expect(eventPageTitle(PAGES[1])).toBe('Untitled page');
    expect(eventPageConfirmText(PAGES[0])).toBe('Summer workshop');
    expect(eventPageConfirmText(PAGES[1])).toBe('parenting-talk');
  });

  it('builds paths under the dashboard base', () => {
    expect(eventPagePublicPath(PAGES[0])).toBe('/event-details/summer-workshop-2026');
    expect(eventPagePublicPath({})).toBeNull();
    expect(eventPageEditPath('/marketing', PAGES[1])).toBe('/marketing/events-cms/e2/edit');
    expect(eventPageNewPath('/superadmin/admin')).toBe('/superadmin/admin/events-cms/create');
  });

  it('finds by id and treats an unknown status as a draft', () => {
    expect(findEventPage(PAGES, 'e1')?.slug).toBe('summer-workshop-2026');
    expect(findEventPage(PAGES, '')).toBeNull();
    expect(statusOf('weird').value).toBe('draft');
  });
});

describe('fetchEventPages / eventPagesApi', () => {
  it('asks once for up to the limit and reads the total', async () => {
    mockFetch.mockResolvedValue({ pages: PAGES, pagination: { total: 2 } });
    await expect(fetchEventPages()).resolves.toEqual({ pages: PAGES, total: 2 });
    expect(mockFetch).toHaveBeenCalledWith('/event-pages/admin', { query: { limit: EVENT_PAGES_LIMIT } });
    mockFetch.mockResolvedValue({ pages: PAGES, pagination: { total: 300 } });
    await expect(fetchEventPages()).resolves.toMatchObject({ total: 300 });
  });

  it('deletes by id', async () => {
    mockFetch.mockResolvedValue({});
    await eventPagesApi.remove('e2');
    expect(mockFetch).toHaveBeenCalledWith('/event-pages/admin/e2', { method: 'DELETE' });
  });
});
