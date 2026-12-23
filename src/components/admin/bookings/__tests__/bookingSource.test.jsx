/** @jest-environment jsdom */
// Story 5.3, criteria 8 and 11: the drawer and the list say who made a booking, what a record did
// not send, and that a couple package is one. Everyone is made up.
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';

const mockGet = jest.fn();
jest.mock('../../../../lib/api/staff', () => ({
  sessionsApi: { getSessionDetails: (...a) => mockGet(...a) },
  adminApi: { getRecordHistory: async () => [] },
  refundsApi: { list: async () => ({ success: true, data: [] }) },
}));
jest.mock('../../../../contexts/AuthContext.js', () => ({ useAuth: () => ({ user: { id: 'u1', role: 'admin' } }) }));

import BookingDrawer, { clearBookingCache } from '../BookingDrawer';
import { extraChips, sessionTypeChip, sourceLabel } from '../bookingFormat';

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const session = (more) => ({
  id: 's-1', status: 'completed', client_id: 'c-1', psychologist_id: 't-1', price: 1000, session_type: 'individual',
  client: { first_name: 'Test', last_name: 'Client' }, psychologist: { first_name: 'Test', last_name: 'Therapist' },
  scheduled_date: '2026-01-05', scheduled_time: '10:00:00', ...more,
});
const NOTE = 'Added as a record of a session. No Meet link, email or WhatsApp was sent.';
const field = async (name) => (await screen.findByText(name, { selector: 'dt' })).nextElementSibling;

const ACTIONS = { primaryFor: () => null, menuFor: () => [] };
beforeEach(() => clearBookingCache());

const open = (full, listRow = null) => {
  mockGet.mockResolvedValue({ success: true, data: { session: full } });
  render(<BookingDrawer bookingId="s-1" isOpen onClose={jest.fn()} actions={ACTIONS} listRow={listRow} />);
};

test.each([
  ['website', 'Website', false],
  ['staff', 'Admin-created', false],
  ['record', 'Add record', true],
  [null, 'Not recorded', false],
  ['something new', 'Not recorded', false],
])('booked_by %s: the drawer says "%s"', async (booked_by, label, isRecord) => {
  // The stored source says nothing of its own beside it.
  open(session({ booked_by, source: 'website' }));
  expect(await field('Source')).toHaveTextContent(label);
  expect(screen.queryAllByText(NOTE)).toHaveLength(isRecord ? 1 : 0);
});

test('a list row without it: nothing is claimed until the full record is there', async () => {
  mockGet.mockReturnValue(new Promise(() => {}));
  render(<BookingDrawer bookingId="s-1" isOpen onClose={jest.fn()} actions={ACTIONS} listRow={session()} />);
  expect(await field('Source')).toHaveTextContent('—');
});

test('a koott-b that does not send it: what its stored source can say', () => {
  expect(sourceLabel(session({ source: 'admin_manual' }))).toBe('Add record');
  expect(sourceLabel(session({ source: 'website' }))).toBe('Website');
  expect(sourceLabel(session({ source: null }))).toBe('Not recorded');
});

test('the list’s chip: a record and a booking by staff are told apart', () => {
  const labels = (b) => extraChips(session(b)).map((c) => c.label);
  expect(labels({ booked_by: 'record' })).toEqual(['Add record']);
  expect(labels({ booked_by: 'staff' })).toEqual(['Manual']);
  expect(labels({ booked_by: 'website' })).toEqual([]);
});

test('a couple package reads so in the list and the drawer, with or without a plan; "Couple" is one session', async () => {
  const label = (b) => sessionTypeChip(session({ session_type: 'couple', ...b })).label;
  expect(label({ session_count: 3 })).toBe('Couple Package (1/3)');
  expect(label({ session_count: 5, package_session_number: 2 })).toBe('Couple Package (2/5)');
  expect(label({ session_count: 1 })).toBe('Couple');
  expect(label({ session_count: 1, package_id: 'k-1' })).toBe('Couple');
  expect(label({ session_count: null, package_id: 'k-1', package: { session_count: 3 } })).toBe('Couple Package (1/3)');
  open(session({ session_type: 'couple', session_count: 3, package_id: 'k-1', package: { package_type: 'package_3' }, booked_by: 'staff' }));
  expect(await field('Session type')).toHaveTextContent('Couple Package (1/3)');
});
