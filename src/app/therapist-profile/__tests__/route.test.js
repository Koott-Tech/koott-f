/**
 * Story 4.2, requirement 1 (D2): /therapist-profile answers one 308, or 503 with
 * Retry-After when the backend cannot be asked. The helper is tested on its own
 * (lib/__tests__/legacyTherapistRedirect.test.js).
 */
jest.mock('../../../lib/legacyTherapistRedirect', () => ({
  RETRY_AFTER_SECONDS: 60,
  legacyTherapistTarget: jest.fn(),
}));

const { legacyTherapistTarget } = require('../../../lib/legacyTherapistRedirect');
const { GET, HEAD } = require('../route');

const req = (q) => new Request(`http://localhost/therapist-profile${q}`);

test('a 308 to the helper’s target, with the doctor it was given (package_id dropped)', async () => {
  legacyTherapistTarget.mockResolvedValue({ status: 308, location: '/service-page/meera-nair' });
  const res = await GET(req('?doctor=abc&package_id=9'));
  expect(legacyTherapistTarget).toHaveBeenLastCalledWith('abc');
  expect(res.status).toBe(308);
  expect(res.headers.get('location')).toBe('/service-page/meera-nair');
});

test('an ad’s parameters ride along, to a therapist and to the listing', async () => {
  for (const location of ['/service-page/meera-nair', '/book-malayali-psychologists']) {
    legacyTherapistTarget.mockResolvedValue({ status: 308, location });
    const res = await GET(req('?gclid=G-1&doctor=abc&utm_source=google&package_id=9'));
    expect(res.headers.get('location')).toBe(`${location}?gclid=G-1&utm_source=google`);
  }
});

test('no doctor: the helper gets null', async () => {
  legacyTherapistTarget.mockResolvedValue({ status: 308, location: '/book-malayali-psychologists' });
  const res = await GET(req(''));
  expect(legacyTherapistTarget).toHaveBeenLastCalledWith(null);
  expect(res.headers.get('location')).toBe('/book-malayali-psychologists');
});

test('backend down: 503 with Retry-After, not cached, no Location', async () => {
  legacyTherapistTarget.mockResolvedValue({ status: 503 });
  const res = await GET(req('?doctor=abc'));
  expect(res.status).toBe(503);
  expect(res.headers.get('retry-after')).toBe('60');
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('location')).toBeNull();
});

test('HEAD answers as GET', () => {
  expect(HEAD).toBe(GET);
});
