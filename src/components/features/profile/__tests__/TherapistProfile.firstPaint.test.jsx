/** @jest-environment jsdom */
// D11.10: what the server page already read (the /details record, the place in
// the demo-media order) is on the first paint, and the profile does not ask for
// it again, so no block or tab pops in later and pushes the page down. Opened
// under the card's sheet, the Book bar does not slide up a second time.
import { act } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import TherapistProfile from '@/components/features/profile';
import { endOpening, startOpening } from '@/lib/profileOpening';
import ProfileSkeleton from '../ProfileSkeleton';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), prefetch: jest.fn() }) }));

const RECORD = {
  id: 't1', name: 'Meera Nair', first_name: 'Meera', last_name: 'Nair',
  designation: 'Psychologist', price: 1500, session_modes: ['online'], languages: ['English'],
};
const DETAILS = { ...RECORD, description: 'Calm, practical sessions from the details record.', approaches: [{ title: 'CBT' }] };

beforeAll(() => {
  window.scrollTo = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true, data: {} }) }));
});

it('draws the server-read details at once and does not fetch them again', async () => {
  render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" initialDetails={DETAILS} initialDemoIndex={1} />);
  expect(screen.getByText('Calm, practical sessions from the details record.')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Approaches I use' })).toBeInTheDocument();
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  const urls = global.fetch.mock.calls.map(([u]) => String(u));
  expect(urls.some((u) => /\/details/.test(u))).toBe(false);
  expect(urls.some((u) => /\/public\/psychologists(\?|$)/.test(u))).toBe(false);
});

it('still fetches the details without them', async () => {
  render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
  await waitFor(() => expect(global.fetch.mock.calls.some(([u]) => /\/details/.test(String(u)))).toBe(true));
});

it('keeps the Book bar still, with the card\'s next time, when it opens under the card\'s sheet', async () => {
  const nextAt = new Date(Date.now() + 30 * 60000).toISOString();
  act(() => startOpening({ href: '/service-page/meera-nair', preview: { id: 't1', nextAt }, content: null }));
  const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" initialDetails={DETAILS} />);
  expect(container.querySelector('#availability > div')).toHaveAttribute('data-settled');
  expect(screen.getByText('Next available in')).toBeInTheDocument();
  await act(async () => { endOpening(); });
});

it('shows the server-read prices in the first paint', async () => {
  render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" initialDetails={DETAILS}
    initialPackages={[{ id: 1, price: 1200, package_type: 'individual', session_count: 1 }]} />);
  expect(screen.getByText('₹1,200')).toBeInTheDocument();
  await act(async () => {});
});

it('draws what the card knew, and placeholders only for the rest', () => {
  const preview = { id: 't1', name: 'Meera Nair', first: 'Meera', role: 'Psychologist', years: 9, price: 1500, languages: ['English'], reg: null, bookable: true, nextAt: null };
  const { container } = render(<ProfileSkeleton preview={preview} />);
  ['Meera Nair', 'Psychologist', '9+ yrs', '₹1,500', 'English', 'Hear Meera', 'Book a session'].forEach((t) => expect(screen.getByText(t)).toBeInTheDocument());
  expect(container.querySelector('p .km-skeleton')).toBeInTheDocument(); // the registration is not known yet
});
