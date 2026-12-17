/**
 * Story 4.2, requirement 1 (D2): the one helper old therapist links go through.
 * Slug, id, unknown and a backend that cannot be asked.
 */
jest.mock('../api/public', () => ({
  publicApi: { therapists: { list: jest.fn(), bySlug: jest.fn() } },
}));

const { publicApi } = require('../api/public');
const { LISTING_PATH, legacyTherapistTarget } = require('../legacyTherapistRedirect');

const MEERA = { id: '11111111-aaaa-4aaa-8aaa-000000000001', first_name: 'Meera', last_name: 'Nair', slug: 'meera-nair-psychologist' };
const RAHUL = { id: '11111111-aaaa-4aaa-8aaa-000000000002', first_name: 'Rahul', last_name: 'Varma' }; // no stored slug
const LIST = { success: true, data: { psychologists: [MEERA, RAHUL] } };

beforeEach(() => {
  publicApi.therapists.list.mockReset().mockResolvedValue(LIST);
  publicApi.therapists.bySlug.mockReset().mockResolvedValue(null);
});

test('no doctor, or a blank one: the listing', async () => {
  await expect(legacyTherapistTarget(null)).resolves.toEqual({ status: 308, location: LISTING_PATH });
  await expect(legacyTherapistTarget('  ')).resolves.toEqual({ status: 308, location: LISTING_PATH });
  expect(publicApi.therapists.list).not.toHaveBeenCalled();
});

test('an id: the therapist’s profile at the stored slug (no second hop)', async () => {
  await expect(legacyTherapistTarget(MEERA.id)).resolves.toEqual({ status: 308, location: '/service-page/meera-nair-psychologist' });
});

test('an id of a therapist with no stored slug: the name’s slug', async () => {
  await expect(legacyTherapistTarget(RAHUL.id)).resolves.toEqual({ status: 308, location: '/service-page/rahul-varma' });
});

test('a stored slug (any case): that profile', async () => {
  publicApi.therapists.bySlug.mockImplementation(async (s) => (s === MEERA.slug ? MEERA : null));
  await expect(legacyTherapistTarget('Meera-Nair-Psychologist')).resolves.toEqual({ status: 308, location: '/service-page/meera-nair-psychologist' });
});

test('an old name slug whose profile lives at the stored slug: that profile in one hop', async () => {
  await expect(legacyTherapistTarget('meera-nair')).resolves.toEqual({ status: 308, location: '/service-page/meera-nair-psychologist' });
});

test('an id or slug that matches no one: the listing', async () => {
  await expect(legacyTherapistTarget('no-such-person')).resolves.toEqual({ status: 308, location: LISTING_PATH });
  await expect(legacyTherapistTarget('99999999-aaaa-4aaa-8aaa-000000000009')).resolves.toEqual({ status: 308, location: LISTING_PATH });
});

test('the backend is down (the list unread): 503, never a redirect', async () => {
  publicApi.therapists.list.mockRejectedValue(new Error('ECONNREFUSED'));
  publicApi.therapists.bySlug.mockResolvedValue(undefined);
  await expect(legacyTherapistTarget(MEERA.id)).resolves.toEqual({ status: 503 });
  await expect(legacyTherapistTarget('meera-nair')).resolves.toEqual({ status: 503 });
});

test('by-slug down and the list without a match: 503 (a not-listed person is only in by-slug)', async () => {
  publicApi.therapists.bySlug.mockResolvedValue(undefined);
  await expect(legacyTherapistTarget('someone-not-listed')).resolves.toEqual({ status: 503 });
});
