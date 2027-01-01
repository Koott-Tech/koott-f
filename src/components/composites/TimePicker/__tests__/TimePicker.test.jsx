/** @jest-environment jsdom */
import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { TimePicker } from '../TimePicker';
import { zoneLine } from '../zoneLine';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

const slot = (time) => ({ date: '2026-12-08', time, startsAt: new Date(`2026-12-08T${time}+05:30`).toISOString() });
const nine = slot('09:00:00');
const three = slot('15:00:00');
const seven = slot('19:00:00');
const props = {
  title: 'Pick a time', firstName: 'Irene', zone: { tz: 'Asia/Kolkata', abbr: 'IST' }, todayKey: '2026-12-08',
  days: ['2026-12-08', '2026-12-09'], freeOn: (k) => (k === '2026-12-08' ? [nine, three] : []), day: '2026-12-08', onDay: jest.fn(),
  month: new Date(2026, 11, 1), onMonth: jest.fn(), monthFree: { '2026-12-08': [nine, three], '2026-12-20': [1, 2, 3, 4] }, onPick: jest.fn(),
};
const groups = () => within(screen.getByRole('group', { name: 'Free start times' })).getAllByRole('group').map((g) => g.getAttribute('aria-label'));

test('the days with their counts, the times by part of the day; a tap answers', () => {
  render(<TimePicker {...props} />);
  expect(screen.getByRole('button', { name: 'Today 8 December 2 left' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Wed 9 December Full' })).toBeDisabled();
  expect(groups()).toEqual(['Morning', 'Afternoon']);
  fireEvent.click(screen.getByRole('button', { name: '3:00 PM' }));
  expect(props.onPick).toHaveBeenCalledWith(three);
  expect(screen.queryByText(/Your times in/)).toBeNull();
});

test('a time someone else just got is struck in its place, and cannot be picked', () => {
  render(<TimePicker {...props} taken={seven} emptyWord="None" />);
  expect(groups()).toEqual(['Morning', 'Afternoon', 'Evening']);
  expect(screen.getByRole('button', { name: /^7:00 PM ?, just booked$/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Wed 9 December None' })).toBeDisabled();
});

test.each(['sheet', 'inline'])('More dates (%s): the month, plenty or a few, no way before this month', (monthIn) => {
  const onMonthDay = jest.fn();
  render(<TimePicker {...props} monthIn={monthIn} onMonthDay={onMonthDay} />);
  fireEvent.click(screen.getByRole('button', { name: 'More dates' }));
  expect(screen.getByText('December 2026')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous month' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Tuesday 8 December, 2 left' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Monday 21 December' })).toHaveTextContent(/^21$/);
  expect(screen.getByRole('button', { name: 'Tuesday 22 December' })).toHaveTextContent('Full'); // a weekday that is worked
  expect(screen.getByRole('button', { name: 'Tuesday 1 December' })).toHaveTextContent(/^1$/); // gone by
  fireEvent.click(screen.getByRole('button', { name: 'Sunday 20 December, plenty of times' }));
  expect(onMonthDay).toHaveBeenCalledWith('2026-12-20');
});

test('a day from the month that is not in the strip gets its own card', () => {
  render(<TimePicker {...props} day="2026-12-20" freeOn={(k) => (k === '2026-12-20' ? [nine] : [])} />);
  expect(screen.getByRole('button', { name: 'Sun 20 December 1 left' })).toHaveAttribute('aria-pressed', 'true');
});

test('abroad: whose clock, and how far apart', () => {
  const winter = new Date('2027-01-01T00:00:00Z');
  expect(zoneLine('Asia/Dubai', 'Irene', winter)).toBe('Your times in Dubai. Irene is 1 hr 30 min ahead');
  expect(zoneLine('America/New_York', 'Irene', new Date('2027-07-01T00:00:00Z'))).toBe('Your times in New York. Irene is 9 hr 30 min ahead');
  expect(zoneLine('Asia/Kolkata', 'Irene', winter)).toBe('');
});
