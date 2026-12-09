/** @jest-environment jsdom */
// The server-rendered profile hydrates without a mismatch when the server's
// clock and time zone differ from the browser's: the HTML is rendered with the
// system clock on 9 Dec and the zone UTC, then hydrated with the clock on
// 10 Dec and the zone Asia/Kolkata. Anything read from the clock or the zone
// during render (the Sessions day strip) would differ, and React reports that
// through onRecoverableError / console.error. The h1 and bio stay in the HTML.
//
// The clock moves with Jest's fake system time. The zone is clientTimeZone()
// (lib/sessionSlots), mocked per phase: Node fixes TZ for the process, and
// Jest's sandboxed process.env cannot switch it mid-test.
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import TherapistProfile2 from '@/components/profile2/TherapistProfile2';
import { clientTimeZone, ymd } from '@/lib/sessionSlots';

jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), prefetch: jest.fn() }) }));
jest.mock('../../../lib/sessionSlots', () => ({ ...jest.requireActual('../../../lib/sessionSlots'), clientTimeZone: jest.fn() }));

const RECORD = {
  id: 't1', name: 'Meera Nair', first_name: 'Meera', last_name: 'Nair',
  designation: 'Psychologist', price: 1500, session_modes: ['online'], languages: ['English', 'Malayalam'],
  description: 'Calm, practical sessions.', area_of_expertise: ['anxiety'],
};
const SERVER_NOW = new Date(2026, 11, 9, 12, 0); // local noon, 9 Dec
const BROWSER_NOW = new Date(2026, 11, 10, 12, 0); // local noon, 10 Dec
const FAKE = { doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'MessageChannel'] };

beforeAll(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.scrollTo = jest.fn();
  if (!window.matchMedia) window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});
afterAll(() => { jest.useRealTimers(); });

it('hydrates the server HTML with no recoverable error when server and browser days differ', async () => {
  // Every request records its URL; none answers (the test is about the first paint).
  global.fetch = jest.fn(() => new Promise(() => {}));

  jest.useFakeTimers({ ...FAKE, now: SERVER_NOW });
  clientTimeZone.mockReturnValue('UTC');
  const element = <TherapistProfile2 therapist={RECORD} bookHref="/book/meera-nair" />;
  const html = renderToString(element);
  expect(html).toMatch(/<h1[^>]*>[^<]*Meera Nair/);
  expect(html).toContain('Calm, practical sessions.');
  expect(ymd(new Date())).toBe('2026-12-09');

  jest.setSystemTime(BROWSER_NOW);
  clientTimeZone.mockReturnValue('Asia/Kolkata');
  expect(ymd(new Date())).toBe('2026-12-10');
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

  // After mount the strip shows the browser's days, and the slots are asked for.
  const labels = [...container.querySelectorAll('.tpf-day')].map((b) => b.getAttribute('aria-label'));
  expect(labels).toHaveLength(3);
  expect(labels[0]).toMatch(/^Today 10:/);
  const slotCall = global.fetch.mock.calls.map(([u]) => String(u)).find((u) => u.includes('/slots'));
  expect(slotCall).toBeTruthy();
  act(() => root.unmount());
});
