/** @jest-environment node */
// Story 8.2: therapists who have left, closed roles and members who never wrote. Google still knows
// their addresses, so each opens the list it belongs to, but only while koott-b has nobody there,
// and never when koott-b could not say.
import { findTherapistBySlug, therapistRedirectSlug } from '@/lib/therapistLookup';
import { publicApi } from '@/lib/api/public';
import { generateMetadata as bookingCalendar } from '../booking-calendar/[slug]/page';
import { generateMetadata as jobPage } from '../jobs/[slug]/page';
import MemberPage, { generateMetadata as memberMetadata } from '../members-area/[id]/profile/page';
import ServicePage, { generateMetadata as servicePage } from '../service-page/[slug]/page';

jest.mock('../../lib/therapistLookup', () => ({ findTherapistBySlug: jest.fn(), therapistRedirectSlug: jest.fn() }));
jest.mock('../../lib/api/public', () => ({ publicApi: { pages: { career: jest.fn(), blogAuthor: jest.fn() }, blogs: { authors: jest.fn() }, therapists: {} } }));
jest.mock('../../components/features/profile/ServicePageClient', () => function ServicePageClient() { return null; });
jest.mock('../../components/features/careers/JobPage', () => ({ JobPage: () => null }));
jest.mock('next/navigation', () => ({
  notFound: () => { throw new Error('404'); },
  permanentRedirect: (to) => { throw new Error(`308 ${to}`); },
}));

const LIST = '/book-malayali-psychologists';
const at = (params, query = {}) => ({ params: Promise.resolve(params), searchParams: Promise.resolve(query) });

beforeEach(() => {
  findTherapistBySlug.mockResolvedValue(null);
  therapistRedirectSlug.mockResolvedValue(null);
  publicApi.pages.career.mockResolvedValue(null);
  publicApi.pages.blogAuthor.mockResolvedValue(null);
  publicApi.blogs.authors.mockResolvedValue({ data: { authors: [{ slug: 'asha' }] } });
});

describe('a therapist who has left', () => {
  test('their page and their booking page open the list, the booking page with the query', async () => {
    await expect(servicePage(at({ slug: 'niya-joseph' }))).rejects.toThrow(/^308 \/book-malayali-psychologists$/);
    await expect(bookingCalendar(at({ slug: 'niya-joseph' }, { utm_medium: 'book_button' }))).rejects.toThrow(`308 ${LIST}?utm_medium=book_button`);
  });

  test('who comes back has their page again', async () => {
    findTherapistBySlug.mockResolvedValue({ id: 't1', slug: 'niya-joseph', first_name: 'Niya', last_name: 'Joseph' });
    await expect(servicePage(at({ slug: 'niya-joseph' }))).resolves.toBeTruthy();
    await expect(bookingCalendar(at({ slug: 'niya-joseph' }))).rejects.toThrow(/^308 \/service-page\/niya-joseph$/);
  });

  test('koott-b could not say: an error, never a redirect that browsers keep', async () => {
    findTherapistBySlug.mockResolvedValue(undefined);
    await expect(servicePage(at({ slug: 'niya-joseph' }))).rejects.toThrow(/unavailable/);
    await expect(bookingCalendar(at({ slug: 'niya-joseph' }))).rejects.toThrow(/unavailable/);
  });

  test('a name nobody ever had is still a 404', async () => {
    await expect(ServicePage(at({ slug: 'no-one-here' }))).rejects.toThrow(/^404$/);
  });
});

describe('a closed role', () => {
  test('opens the careers page; an unknown one is a 404', async () => {
    await expect(jobPage(at({ slug: 'psychologist' }))).rejects.toThrow(/^308 \/jobs$/);
    await expect(jobPage(at({ slug: 'no-such-role' }))).rejects.toThrow(/^404$/);
  });

  test('has its page again once it is open; no answer is an error', async () => {
    publicApi.pages.career.mockResolvedValue({ career: { slug: 'psychologist', title: 'Psychologist' } });
    await expect(jobPage(at({ slug: 'psychologist' }))).resolves.toBeTruthy();
    publicApi.pages.career.mockRejectedValue(new Error('koott-b is away'));
    await expect(jobPage(at({ slug: 'psychologist' }))).rejects.toThrow('koott-b is away');
  });
});

// The page and its metadata run side by side: when only one redirects, the other's 404 wins.
describe.each([['the page', MemberPage], ['its metadata', memberMetadata]])('a member of the old site: %s', (_, memberPage) => {
  const NUMBER = '00000000-0000-4000-8000-000000000001';
  test('who never wrote: the blog, also with Wix\'s digits after the number', async () => {
    await expect(memberPage(at({ id: NUMBER }))).rejects.toThrow(/^308 \/blog$/);
    await expect(memberPage(at({ id: `${NUMBER}15253` }))).rejects.toThrow(/^308 \/blog$/);
  });

  test('an author koott-b cannot show right now is never sent away', async () => {
    publicApi.blogs.authors.mockResolvedValue({ data: { authors: [{ slug: NUMBER }] } });
    await expect(memberPage(at({ id: NUMBER }))).rejects.toThrow(/^404$/);
    publicApi.blogs.authors.mockRejectedValue(Object.assign(new Error('no such endpoint'), { status: 404 }));
    await expect(memberPage(at({ id: NUMBER }))).rejects.toThrow(/^404$/);
    publicApi.blogs.authors.mockRejectedValue(new Error('koott-b is away'));
    await expect(memberPage(at({ id: NUMBER }))).rejects.toThrow('koott-b is away');
  });

  test('an author has their page; a name nobody has is a 404; no answer is an error', async () => {
    publicApi.pages.blogAuthor.mockResolvedValue({ author: { name: 'Asha', slug: NUMBER }, posts: [] });
    await expect(memberPage(at({ id: NUMBER }))).resolves.toBeTruthy();
    publicApi.pages.blogAuthor.mockResolvedValue(null);
    await expect(memberPage(at({ id: 'nobody' }))).rejects.toThrow(/^404$/);
    publicApi.pages.blogAuthor.mockRejectedValue(new Error('koott-b is away'));
    await expect(memberPage(at({ id: NUMBER }))).rejects.toThrow('koott-b is away');
  });
});
