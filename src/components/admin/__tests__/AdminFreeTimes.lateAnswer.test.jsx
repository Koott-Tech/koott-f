/** @jest-environment jsdom */
// Story 5.8: the finance window's free times. An answer that was asked for before the day or
// the length was changed is another list's, and must not replace the one on screen.
import { act, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

jest.mock('../../../lib/api/staff', () => ({ adminApi: { getPsychologistAvailabilityForReschedule: jest.fn() } }));

import AdminFreeTimes from '../AdminFreeTimes';

const { adminApi } = require('../../../lib/api/staff');
const ask = adminApi.getPsychologistAvailabilityForReschedule;
const answer = (date, ...starts) => ({ data: { availability: [{ date, available_slots: starts }] } });
const times = (kind, date = '2099-01-05') => <AdminFreeTimes suggestionsOnly psychologistId="t-1" date={date} kind={kind} value="" onChange={jest.fn()} />;

let waiting;
beforeEach(() => {
  waiting = [];
  ask.mockReset();
  ask.mockImplementation((id, date, _to, { type }) => new Promise((resolve, reject) => { waiting.push({ date, type, resolve, reject }); }));
});
const come = (i, value) => act(async () => { waiting[i].resolve(value); });

test('a late answer for another length is dropped', async () => {
  const { rerender } = render(times('individual'));
  rerender(times('couple'));
  await come(1, answer('2099-01-05', '9:30 AM'));
  await come(0, answer('2099-01-05', '10:00 AM'));
  expect(screen.getByRole('button', { name: '9:30 AM' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '10:00 AM' })).toBeNull();
});

test('a late answer for another day is dropped, and a late failure too', async () => {
  const { rerender } = render(times('individual'));
  rerender(times('individual', '2099-01-06'));
  await come(1, answer('2099-01-06', '9:30 AM'));
  await come(0, answer('2099-01-05', '10:00 AM')); // no such day in it: it would empty the list
  expect(screen.getByRole('button', { name: '9:30 AM' })).toBeInTheDocument();
  rerender(times('couple', '2099-01-06'));
  rerender(times('individual', '2099-01-07'));
  await come(3, answer('2099-01-07', '8:00 AM'));
  await act(async () => { waiting[2].reject(new Error('offline')); });
  expect(screen.getByRole('button', { name: '8:00 AM' })).toBeInTheDocument();
  expect(screen.queryByText(/Could not load/)).toBeNull();
});
