/** @jest-environment node */
// Story 11.2 (requirement 9; epic Decision 2026-12-11): koott-b's GET /api/careers
// answers { success, message: 'Careers retrieved successfully', data: { careers,
// pagination } } with only the open careers (pinned by koott-b's careersPublic test).
// Fed that body, publicApi.careers.openings() gives the open career, so /jobs and
// /career list it.
import { publicApi } from '@/lib/api/public';

const OPEN = { id: 'car-1', slug: 'clinical-psychologist', title: 'Clinical Psychologist', status: 'open' };
const BODY = {
  success: true,
  message: 'Careers retrieved successfully',
  data: { careers: [OPEN], pagination: { page: 1, limit: 10, total: 1, totalPages: 1 } },
};

afterEach(() => { delete global.fetch; });

describe('publicApi.careers against koott-b\'s GET /api/careers', () => {
  it('openings() reads data.careers: the open career', async () => {
    global.fetch = jest.fn(async () => new Response(JSON.stringify(BODY), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    await expect(publicApi.careers.openings()).resolves.toEqual([OPEN]);
    expect(String(global.fetch.mock.calls[0][0])).toBe(`${process.env.NEXT_PUBLIC_API_URL}/careers`);
  });

  it('opening(slug) finds it in the list when there is no by-slug answer', async () => {
    global.fetch = jest.fn(async (url) => (String(url).includes('/careers/slug/')
      ? new Response('{"success":false,"message":"Career not found"}', { status: 404 })
      : new Response(JSON.stringify(BODY), { status: 200 })));
    await expect(publicApi.careers.opening('clinical-psychologist')).resolves.toEqual(OPEN);
  });
});
