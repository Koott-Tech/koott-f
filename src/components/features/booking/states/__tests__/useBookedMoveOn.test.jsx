/** @jest-environment jsdom */
/**
 * Booked and its ticket (story 4.2's beats; the 1 Jan 2027 design), on a fake clock: the tick at
 * 700 ms, the ticket 1.4 s later, and then nothing by itself: the client opens the session
 * or closes it. Reduced motion keeps the beats.
 */
import '@testing-library/jest-dom';
import fs from 'node:fs';
import path from 'node:path';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { BOOKED_HOLD_MS, BOOKED_TICK_MS, bookedSessionPath, useBookedMoveOn } from '../useBookedMoveOn';
import { BookedState } from '../BookedState';
import { PackageBooked } from '../PackageBooked';

const setReducedMotion = (on) => {
  window.matchMedia = jest.fn().mockImplementation((q) => ({
    matches: on && /prefers-reduced-motion: reduce/.test(q), media: q,
    addEventListener: jest.fn(), removeEventListener: jest.fn(), addListener: jest.fn(), removeListener: jest.fn(),
  }));
};
const pass = (ms) => act(() => { jest.advanceTimersByTime(ms); });
const toTicket = () => { pass(BOOKED_TICK_MS); pass(BOOKED_HOLD_MS); };

beforeEach(() => {
  jest.useFakeTimers();
  setReducedMotion(false);
});
afterEach(() => jest.useRealTimers());

test.each([[false], [true]])('the tick at 700 ms, the ticket 1.4 s later (reduced motion: %s)', (reduced) => {
  setReducedMotion(reduced);
  const booked = { at: 1 };
  const { result } = renderHook(() => useBookedMoveOn({ booked }));
  expect(result.current).toEqual({ settled: false, leaving: false, transition: !reduced });
  pass(BOOKED_TICK_MS - 1);
  expect(result.current.settled).toBe(false);
  pass(1);
  expect(result.current.settled).toBe(true);
  pass(BOOKED_HOLD_MS - 1);
  expect(result.current.leaving).toBe(false);
  pass(1);
  expect(result.current.leaving).toBe(true);
});

test('a new booking starts the beats over; no booking, no beats', () => {
  let booked = { at: 1 };
  const { result, rerender } = renderHook(() => useBookedMoveOn({ booked }));
  toTicket();
  expect(result.current.leaving).toBe(true);
  booked = { at: 2 };
  rerender();
  expect(result.current).toMatchObject({ settled: false, leaving: false });
  booked = null;
  rerender();
  pass(60_000);
  expect(result.current).toMatchObject({ settled: false, leaving: false });
});

const ID = '3f2b1c9a-0000-4000-8000-000000000001';
const TICKET = {
  name: 'Meera Nair', role: 'Clinical Psychologist', startsAt: '2027-01-01T13:30:00.000Z', tz: 'Asia/Kolkata', zoneShort: 'IST',
  minutes: 50, place: 'online', mode: 'video', kind: 'individual', number: 1, total: 3, sessionId: ID, paid: '₹3,499',
};

test('the moment, then the ticket, which stays until the client acts', () => {
  const onSession = jest.fn();
  const onClose = jest.fn();
  const booked = { at: 1 };
  const { container } = render(<BookedState booked={booked} ticket={TICKET} onSession={onSession} onClose={onClose} />);
  expect(screen.getByRole('status')).toHaveTextContent(/^Booked$/);
  expect(container.querySelectorAll('[data-booked-glyph]')).toHaveLength(1);
  expect(screen.queryByRole('button')).toBeNull();
  toTicket();
  expect(screen.getByRole('heading', { level: 1, name: 'Session booked' })).toHaveFocus();
  const text = container.querySelector('[data-ticket]').textContent;
  for (const part of ['DateFri, 1 Jan', 'Time7:00 PM IST50 minutes', 'Meet onGoogle MeetVideo call', 'SessionIndividual1 of 3 sessions', 'Paid₹3,499']) {
    expect(text).toContain(part);
  }
  expect(screen.getByRole('button', { name: 'Copy the booking id' })).toBeInTheDocument();
  pass(600_000);
  expect(onSession).not.toHaveBeenCalled();
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'View session' }));
  expect(onSession).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

test('in person: the place, with the way there', () => {
  const booked = {};
  const { container } = render(<BookedState booked={booked} ticket={{ ...TICKET, place: 'in_person', mode: null, address: '12 Beach Road, Calicut' }} />);
  toTicket();
  expect(container).toHaveTextContent('PlaceKoott, CalicutDirections');
  expect(screen.getByRole('link', { name: 'Directions' })).toHaveAttribute('href', expect.stringContaining('12%20Beach%20Road'));
});

test('only an id known: the ticket leaves the rest out', () => {
  const { container } = render(<BookedState booked="s-9" ticket={{ sessionId: ID }} />);
  toTicket();
  expect(screen.getByText('Booking ID')).toBeInTheDocument();
  expect(container.textContent).not.toMatch(/undefined|null|Invalid|Date|Paid/);
});

test('a session of a pack: another one while some are left', () => {
  const onAnother = jest.fn();
  const booked = { left: 2 };
  const { rerender } = render(<PackageBooked booked={booked} ticket={TICKET} onAnother={onAnother} />);
  toTicket();
  fireEvent.click(screen.getByRole('button', { name: 'Book another session (2 left)' }));
  expect(onAnother).toHaveBeenCalled();
  const last = { left: 0 };
  rerender(<PackageBooked booked={last} ticket={TICKET} onAnother={onAnother} />);
  toTicket();
  expect(screen.queryByRole('button', { name: /another session/ })).toBeNull();
});

test('where "View session" goes', () => {
  expect(bookedSessionPath('s-1')).toBe('/profile/sessions/s-1');
  expect(bookedSessionPath(null)).toBe('/profile/sessions');
});

test('the CSS moves only transform and opacity (and draws the tick), and reduced motion only fades', () => {
  const css = fs.readFileSync(path.join(__dirname, '../Booked.module.css'), 'utf8');
  for (const [, name, frames] of css.matchAll(/@keyframes (\w+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g)) {
    const moved = [...frames.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]).filter((p) => !['opacity', 'transform', 'stroke-dashoffset'].includes(p));
    expect([name, moved]).toEqual([name, []]);
  }
  expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*\.rise\.rise \{ transform: none; transition-property: opacity; \}/);
});
