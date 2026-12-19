/** @jest-environment jsdom */
// The server-rendered Home hydrates without a mismatch when the server's clock
// and time zone differ from the browser's: the HTML is rendered with the system
// clock on 9 Dec and the zone UTC (a UTC server, or an ISR copy built the day
// before), then hydrated with the clock on 10 Dec and the zone Asia/Kolkata.
// Anything read from the clock or the zone during render (a card's "Next
// available" / "Next available in", a review's "2 weeks ago") would differ, and React
// reports that through onRecoverableError / console.error (#418 in production).
//
// The clock moves with Jest's fake system time. The zone is the one whenLabel
// (lib/nextAvailable) falls back to, Intl.DateTimeFormat().resolvedOptions(),
// mocked per phase: Node fixes TZ for the process, and Jest's sandboxed
// process.env cannot switch it mid-test. As in TherapistProfile2.hydration.test.
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import Home from '@/components/features/home/Home';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }) }));
jest.mock('../../../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: null, isAuthenticated: () => false, isLoading: false, login: jest.fn(), logout: jest.fn() }),
  // SiteMenu (story 2.1) reads the user through the optional hook.
  useOptionalAuth: () => null,
}));

// Fixed instants (noon in Kolkata), not local-time constructors: the test must
// give the same result whatever zone runs Jest (the Mac is IST, CI is UTC).
const SERVER_NOW = new Date('2026-12-09T06:30:00.000Z'); // 9 Dec
const BROWSER_NOW = new Date('2026-12-10T06:30:00.000Z'); // 10 Dec
const FAKE = { doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'MessageChannel'] };

const person = (id, first) => ({
  id, first_name: first, last_name: 'Nair', name: `${first} Nair`, designation: 'Psychologist',
  price: 1500, languages: ['English', 'Malayalam'], area_of_expertise: ['anxiety'],
});
// Meera: 13:00Z on 10 Dec, later that day in Kolkata (and in UTC): "Tomorrow" to the
// server, "Today" to the browser. Arun: 30 minutes after the browser's now, so the
// browser's card says "Next available in 30 min" and the server's a date.
const INITIAL = {
  list: [person('t1', 'Meera'), person('t2', 'Arun')],
  order: [
    { id: 't1', nextAvailableAt: '2026-12-10T13:00:00.000Z', slotsOnDay: 1 },
    { id: 't2', nextAvailableAt: new Date(BROWSER_NOW.getTime() + 30 * 60_000).toISOString(), slotsOnDay: 1 },
  ],
  at: SERVER_NOW.getTime(),
  // Story 3.15: a curated review's "2 weeks ago" is read from the browser's clock.
  expertise: [{ value: 'anxiety-disorders', label: 'Anxiety disorders', sortOrder: 10, isActive: true }],
  reviews: [{ id: 'r1', quote: 'Simple and private.', initials: 'R.', rating: 5, concern: 'Anxiety', sessions: 6, reviewedOn: '2026-11-25' }],
};

const realResolved = Intl.DateTimeFormat.prototype.resolvedOptions;
const inZone = (timeZone) => jest.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
  .mockImplementation(function resolvedOptions() { return { ...realResolved.call(this), timeZone }; });

// jsdom has no 2D canvas; the in-season Snowfall (D11.2) gets none and draws nothing.
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = () => null;
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollTo = jest.fn();
  // jsdom has no media playback; the cards' voice notes pause on unmount.
  window.HTMLMediaElement.prototype.pause = () => {};
  window.HTMLMediaElement.prototype.load = () => {};
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
});
afterEach(() => { jest.restoreAllMocks(); });
afterAll(() => { jest.useRealTimers(); });

it('hydrates the server HTML with no recoverable error when server and browser clocks and zones differ', async () => {
  // No request answers: the test is about the first paint and hydration.
  global.fetch = jest.fn(() => new Promise(() => {}));

  jest.useFakeTimers({ ...FAKE, now: SERVER_NOW });
  inZone('UTC');
  const element = <Home initial={INITIAL} />;
  const html = renderToString(element);
  // The cards themselves are in the HTML; nothing read from the clock is.
  expect(html).toContain('Meera Nair');
  expect(html).toContain('Arun Nair');
  expect(html).not.toMatch(/Today,|Tomorrow,|\d+ min</);
  expect(html).toContain('Simple and private.');
  expect(html).not.toMatch(/weeks? ago/);

  jest.setSystemTime(BROWSER_NOW);
  jest.restoreAllMocks();
  inZone('Asia/Kolkata');
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container);
  const errors = [];
  const spy = jest.spyOn(console, 'error').mockImplementation((...a) => { errors.push(a.map(String).join(' ')); });
  let root;
  await act(async () => {
    root = hydrateRoot(container, element, { onRecoverableError: (e) => errors.push(`recoverable: ${e?.message || e}`) });
  });
  spy.mockRestore();
  expect(errors).toEqual([]);

  // Once hydrated: the browser's own "Next available". The top of the page (D2.5)
  // hydrates as the server drew it: one h1, the first hero line, the badges.
  const values = [...container.querySelectorAll('[data-therapist-card] .value')].map((n) => n.textContent);
  expect(values).toEqual(expect.arrayContaining([expect.stringMatching(/^Today, \d/), '30 min']));
  // D11.6: Figma's review card (10707:12398) carries no date, so no review age.
  expect(container.querySelectorAll('h1')).toHaveLength(1);
  expect(container.querySelector('[data-hero-line="on"]').textContent).toBe('Stress less');
  expect(container.textContent).toContain('46k+');
  act(() => root.unmount());
  container.remove();
});
