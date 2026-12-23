/** @jest-environment jsdom */
// A therapist koott-b answers with `bookable: false` (not listed, by-slug only)
// keeps their profile but offers no way into /book or payment; a record without
// `bookable` (every list record) is bookable, as before.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import TherapistProfile from '@/components/features/profile';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push, prefetch: jest.fn() }) }));

const day = (offset) => {
  const d = new Date(Date.now() + offset * 86400e3);
  return d.toISOString().slice(0, 10);
};

function fakeFetch() {
  return jest.fn((url) => {
    const u = String(url);
    let data = {};
    if (u.includes('/packages')) data = { packages: [{ id: 'p1', package_type: 'individual', session_count: 1, price: 749, is_active: true }] };
    else if (u.includes('/order')) data = { order: [{ id: 't1', nextAvailableAt: new Date(Date.now() + 7200e3).toISOString(), slotsOnDay: 3 }] };
    else if (u.includes('/slots')) {
      const startsAt = new Date(Date.now() + 7200e3).toISOString();
      data = { days: [{ date: day(0), slots: [{ time: '10:00:00', startsAt }] }] };
    }
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true, data }) });
  });
}

const RECORD = {
  id: 't1', name: 'Neeraja S Mahesh', first_name: 'Neeraja S', last_name: 'Mahesh',
  designation: 'Consultant Psychologist', price: 749, session_modes: ['online'], languages: ['English', 'Malayalam'],
  description: 'Calm sessions.', slug: 'neeraja-s-mahesh',
};

// 10:00 IST, so "two hours away" is always today at 12, whatever the time of day the test
// runs at. Only Date is faked: the waits below use real timers.
const NOW = Date.parse('2026-12-08T10:00:00+05:30');
beforeEach(() => {
  jest.useFakeTimers({ now: NOW, doNotFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'setImmediate', 'clearImmediate', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'queueMicrotask', 'nextTick', 'performance', 'hrtime'] });
});
afterEach(() => { jest.useRealTimers(); });

beforeAll(() => {
  window.scrollTo = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

describe('TherapistProfile and bookable', () => {
  it('offers booking when `bookable` is missing', async () => {
    global.fetch = fakeFetch();
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/neeraja-s-mahesh" />);
    expect(screen.getByRole('button', { name: 'Book a session' })).toBeInTheDocument();
    // The Book bar carries the next free time (the order's, two hours away), as the card's line writes it.
    const next = container.querySelector('[data-next-free]');
    await waitFor(() => expect(next).toHaveTextContent(/^Next availableToday, 12 PM$/));
    // No Availability tab or section any more (P3).
    expect(screen.queryByRole('button', { name: 'Availability' })).toBeNull();
    expect(container.querySelector('[data-sec="availability"]')).toBeNull();
    expect(screen.queryByText('Not taking new bookings')).toBeNull();
  });

  it('opens booking on the date step from Book and from the time', async () => {
    global.fetch = fakeFetch();
    push.mockClear();
    const { container } = render(<TherapistProfile therapist={RECORD} bookHref="/book/neeraja-s-mahesh" />);
    fireEvent.click(screen.getByRole('button', { name: 'Book a session' }));
    fireEvent.click(container.querySelector('[data-next-free]'));
    expect(push.mock.calls.map(([h]) => h)).toEqual([
      '/book/neeraja-s-mahesh?type=individual&step=date',
      '/book/neeraja-s-mahesh?type=individual&step=date',
    ]);
  });

  it('offers no booking, times, plans or price when `bookable: false`', async () => {
    global.fetch = fakeFetch();
    const { container } = render(<TherapistProfile therapist={{ ...RECORD, bookable: false }} bookHref="/book/neeraja-s-mahesh" />);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    await new Promise((r) => { setTimeout(r, 20); });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Neeraja S Mahesh');
    expect(screen.queryByRole('button', { name: 'Book a session' })).toBeNull();
    expect(container.querySelector('a[href^="/book"]')).toBeNull();
    expect(screen.queryByText(/₹/)).toBeNull();
    expect(screen.getByText('Not taking new bookings')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Availability' })).toBeNull();
    expect(screen.queryByText('Starts from')).toBeNull();
    const asked = global.fetch.mock.calls.map(([u]) => String(u));
    expect(asked.some((u) => /\/order|\/packages|\/slots/.test(u))).toBe(false);
  });
});

describe('their own client, after "Book a follow-up" (story 2.4)', () => {
  const NOT_NOW = 'This therapist is not taking bookings right now. Please choose another therapist, or talk to our team.';

  it('says why, with another therapist or the team; the public profile keeps its short words only', async () => {
    global.fetch = fakeFetch();
    const { unmount } = render(<TherapistProfile therapist={{ ...RECORD, bookable: false }} bookHref="/book/neeraja-s-mahesh" waysOn />);
    expect(screen.getByText(NOT_NOW)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose another therapist' })).toHaveAttribute('href', '/book-malayali-psychologists');
    expect(screen.getByRole('link', { name: 'Talk to our team' }).getAttribute('href')).toMatch(/^https:\/\/wa\.me\//);
    await waitFor(() => expect(global.fetch).toHaveBeenCalled());
    unmount();
    render(<TherapistProfile therapist={{ ...RECORD, bookable: false }} bookHref="/book/neeraja-s-mahesh" />);
    expect(screen.queryByText(NOT_NOW)).toBeNull();
    await waitFor(() => expect(screen.getByText('Not taking new bookings')).toBeInTheDocument());
  });
});
