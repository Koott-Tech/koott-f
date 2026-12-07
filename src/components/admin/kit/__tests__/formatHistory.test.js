import { formatHistoryEntry, formatWhen } from '@/components/admin/kit/formatHistory';

const NOW = new Date('2026-12-07T06:00:00Z');
const base = {
  id: 'e1',
  action: 'RECORD_CHANGED',
  verb: 'changed',
  at: '2026-12-03T04:32:00Z', // 10:02 in India
  user_email: 'ops@koott.in',
  actor: { id: 'u1', email: 'ops@koott.in', name: null, role: 'operations' },
};

test('a status change reads with labels, the actor and India time', () => {
  const line = formatHistoryEntry({ ...base, details: { field: 'status', from: 'booked', to: 'no_show', via: 'no_show' } }, { now: NOW });
  expect(line.kind).toBe('change');
  expect(line.summary).toBe('Status changed Upcoming → No-show');
  expect(line.text).toBe('Status changed Upcoming → No-show by ops@koott.in · 3 Dec 10:02');
  expect(line.isRevert).toBe(false);
});

test('a therapist change uses the labels and the actor name', () => {
  const line = formatHistoryEntry(
    {
      ...base,
      actor: { ...base.actor, name: 'Asha Menon' },
      details: { field: 'psychologist_id', from: 'p-1', to: 'p-2' },
      labels: { from: 'Dr Ravi Nair', to: 'Dr Meera Iyer' },
    },
    { now: NOW },
  );
  expect(line.text).toBe('Therapist changed Dr Ravi Nair → Dr Meera Iyer by Asha Menon · 3 Dec 10:02');
});

test('a revert reads as Undid', () => {
  const line = formatHistoryEntry(
    { ...base, details: { field: 'status', from: 'no_show', to: 'booked', via: 'revert', revert_of: 'e0' } },
    { now: NOW },
  );
  expect(line.isRevert).toBe(true);
  expect(line.summary).toBe('Undid status change: No-show → Upcoming');
});

test('an unknown field is humanised; overrides win; views are their own kind', () => {
  const unknown = formatHistoryEntry({ ...base, details: { field: 'meeting_link_url', from: 'a', to: 'b' } }, { now: NOW });
  expect(unknown.summary).toBe('Meeting link url changed a → b');

  const custom = formatHistoryEntry(
    { ...base, details: { field: 'price', from: 1500, to: 2000 } },
    { now: NOW, formatField: (f) => (f === 'price' ? 'Fee' : undefined) },
  );
  expect(custom.summary).toBe('Fee changed ₹1,500 → ₹2,000');

  const set = formatHistoryEntry({ ...base, details: { field: 'package_id', from: null, to: '0f9c2a1e-1111-2222-3333-444455556666' } }, { now: NOW });
  expect(set.summary).toBe('Package set to #0f9c2a1e');

  const view = formatHistoryEntry({ ...base, action: 'RECORD_VIEWED', verb: 'viewed', details: null }, { now: NOW });
  expect(view.kind).toBe('view');
});

test('formatWhen adds the year outside the current one', () => {
  expect(formatWhen('2025-12-03T04:32:00Z', NOW)).toBe('3 Dec 2025 10:02');
  expect(formatWhen('', NOW)).toBe('');
});
