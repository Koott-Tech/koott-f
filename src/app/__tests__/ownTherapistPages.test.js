/** @jest-environment node */
// Story 2.4: the private pages of a client's own, hidden therapist. Never indexed, a 404 only
// when koott-b said so, and an error (never a 404) when it could not say. Everyone is made up.
const mockOwn = jest.fn();
jest.mock('next/headers', () => ({ cookies: async () => ({ get: () => ({ value: 'asha' }) }) }));
jest.mock('next/navigation', () => ({ notFound: () => { throw new Error('404'); } }));
jest.mock('../../lib/api/ownTherapist', () => ({ ownTherapist: (...a) => mockOwn(...a), ownTherapistDetails: async () => null }));
jest.mock('../../components/features/booking/BookingFlow', () => function BookingFlow() { return null; });
jest.mock('../../components/features/profile/ServicePageClient', () => function ServicePageClient() { return null; });

const profile = require('../own-therapist/service-page/[slug]/page');
const booking = require('../own-therapist/book/[slug]/page');

const props = () => ({ params: Promise.resolve({ slug: 'devika-raman' }), searchParams: Promise.resolve({ package: 'cp-1' }) });

test('neither page is ever indexed, whatever the site allows', async () => {
  mockOwn.mockResolvedValue({ id: 't7', first_name: 'Devika', last_name: 'Raman' });
  expect((await profile.generateMetadata(props())).robots).toEqual({ index: false, follow: false });
  expect(booking.metadata.robots).toEqual({ index: false, follow: false });
});

test.each([['the profile', profile.default], ['booking', booking.default]])('%s: nobody of theirs is a 404; no answer is an error', async (_, Page) => {
  mockOwn.mockResolvedValue(null);
  await expect(Page(props())).rejects.toThrow('404');
  mockOwn.mockResolvedValue(undefined);
  await expect(Page(props())).rejects.toThrow(/could not say/);
  mockOwn.mockResolvedValue({ id: 't7' });
  await expect(Page(props())).resolves.toBeTruthy();
});
