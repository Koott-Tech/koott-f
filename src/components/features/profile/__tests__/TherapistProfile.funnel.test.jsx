/** @jest-environment jsdom */
/**
 * Story 4.2, requirement 10: the profile is the funnel's second step. It sends
 * counsellor_profile_view once for the therapist shown (consent still decides,
 * inside lib analytics, whether it leaves the browser).
 */
import '@testing-library/jest-dom';
import { render, waitFor } from '@testing-library/react';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), prefetch: jest.fn() }) }));
jest.mock('../../../../analytics', () => ({ track: jest.fn(), trackPopup: jest.fn() }));

const { track } = require('../../../../analytics');
const TherapistProfile = require('..').default;

const RECORD = { id: 't1', slug: 'meera-nair', name: 'Meera Nair', first_name: 'Meera', last_name: 'Nair', price: 1500 };

beforeAll(() => {
  window.scrollTo = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

test('counsellor_profile_view once, with the therapist, however often it draws', async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true, data: {} }) }));
  const { rerender } = render(<TherapistProfile therapist={RECORD} bookHref="/book/meera-nair" />);
  rerender(<TherapistProfile therapist={{ ...RECORD }} bookHref="/book/meera-nair" />);
  await waitFor(() => expect(global.fetch).toHaveBeenCalled());
  const views = track.mock.calls.filter(([name]) => name === 'counsellor_profile_view');
  expect(views).toEqual([['counsellor_profile_view', {}, { psychologistId: 't1' }]]);
});
