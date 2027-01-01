/** @jest-environment jsdom */
import { readFileSync } from 'node:fs';
import { act, render, screen } from '@testing-library/react';
import { BookedState } from '../BookedState';
import { BOOKED_HOLD_MS, BOOKED_TICK_MS } from '../useBookedMoveOn';

const ticket = { name: 'Irene Cherian', sessionId: 'a1b2c3d4-0000', place: 'online' };
const css = readFileSync('src/components/features/booking/states/Booked.module.css', 'utf8');
const rule = (sel) => css.slice(css.indexOf(`\n${sel} {`)).split('}')[0];

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('the ticket is there from the start, out of reach, and is the same one when it rises', () => {
  const { container } = render(<BookedState booked="s1" ticket={ticket} onSession={() => {}} onClose={() => {}} />);
  const drawn = container.querySelector('[data-ticket]');
  expect(drawn.parentElement.hasAttribute('inert')).toBe(true);
  expect(screen.queryByRole('button', { name: 'View session' })).toBeNull();
  act(() => { jest.advanceTimersByTime(BOOKED_TICK_MS); });
  act(() => { jest.advanceTimersByTime(BOOKED_HOLD_MS); });
  expect(container.querySelector('[data-ticket]')).toBe(drawn);
  expect(drawn.parentElement.hasAttribute('inert')).toBe(false);
  expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Session booked' }));
  expect(screen.getByRole('button', { name: 'View session' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
});

it('the clover and the ticket move as one: the same way, time and curve', () => {
  const move = 'transform var(--km-dur-ticket) var(--km-ease-drawer)';
  for (const sel of ['.markSpot', '.rise']) expect(rule(sel)).toContain('translateY(var(--booked-rise))');
  for (const sel of ['.lifted .markSpot', '.lifted .rise']) expect(rule(sel)).toContain(`transition: ${move}`);
  expect(rule('.rise')).not.toContain('filter');
});
