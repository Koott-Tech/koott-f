/** @jest-environment node */
// Story 8.2: koott.in's /booking-calendar/<slug> answers one 308 to the same person's profile.
import { findTherapistBySlug, therapistRedirectSlug } from '@/lib/therapistLookup';
import BookingCalendarPage, { generateMetadata } from '../page';

jest.mock('../../../../lib/therapistLookup', () => ({ findTherapistBySlug: jest.fn(), therapistRedirectSlug: jest.fn() }));
jest.mock('next/navigation', () => ({
  notFound: () => { throw new Error('404'); },
  permanentRedirect: (to) => { throw new Error(`308 ${to}`); },
}));

const ask = (slug, query = {}) => ({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(query) });
beforeEach(() => { findTherapistBySlug.mockResolvedValue(null); therapistRedirectSlug.mockResolvedValue(null); });

describe.each([['the page', BookingCalendarPage], ['its metadata', generateMetadata]])('%s', (_, answer) => {
  test('someone at that slug: their profile, with the query', async () => {
    findTherapistBySlug.mockResolvedValue({ id: 't1', slug: 'irene-mariam' });
    await expect(answer(ask('irene-mariam'))).rejects.toThrow(/^308 \/service-page\/irene-mariam$/);
    await expect(answer(ask('irene-mariam', { utm_source: 'meta', a: ['1', '2'] }))).rejects.toThrow('308 /service-page/irene-mariam?utm_source=meta&a=1&a=2');
  });

  test('an old name slug: straight to the profile’s own slug, one hop', async () => {
    therapistRedirectSlug.mockResolvedValue('shuhaima-katti');
    await expect(answer(ask('shuhaima-hanna-katti'))).rejects.toThrow(/^308 \/service-page\/shuhaima-katti$/);
  });

  test('no one: a 404, never a redirect to a guess', async () => {
    await expect(answer(ask('koottukaari'))).rejects.toThrow(/^404$/);
  });

  test('koott-b cannot be asked: an error, not a 404 and not a redirect', async () => {
    findTherapistBySlug.mockResolvedValue(undefined);
    await expect(answer(ask('irene-mariam'))).rejects.toThrow('Therapist data unavailable');
  });
});
