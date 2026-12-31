import { isFullyBooked, packWith, tellMeText } from '../clientPack';

const NOW = Date.parse('2026-12-31T10:00:00+05:30');
const row = (over = {}) => ({ id: 1, psychologist_id: 't1', total_sessions: 3, remaining_sessions: 2, remaining_sessions_for_booking: 2, status: 'active', ...over });

describe('packWith', () => {
  it('is the pack with this therapist that has a session left, the next session counted', () => {
    expect(packWith([row({ valid_until: '2027-03-30T12:00:00Z' })], 't1', NOW)).toEqual({ id: 1, left: 2, total: 3, sessionNo: 2, useBy: '30 Mar 2027' });
    expect(packWith([row({ next_session_number: 3 })], 't1', NOW)).toMatchObject({ sessionNo: 3, useBy: '' });
  });
  it('is nothing with another therapist, none left, or no rows', () => {
    expect(packWith([row({ psychologist_id: 't2' })], 't1', NOW)).toBeNull();
    expect(packWith([row({ remaining_sessions: 0, remaining_sessions_for_booking: 0 })], 't1', NOW)).toBeNull();
    expect(packWith(undefined, 't1', NOW)).toBeNull();
  });
  it('takes the one that ends first', () => {
    expect(packWith([row(), row({ id: 2, valid_until: '2027-05-01T00:00:00Z' }), row({ id: 3, valid_until: '2027-02-01T00:00:00Z' })], 't1', NOW).id).toBe(3);
  });
});

it('isFullyBooked only when both reads answered and neither has a time', () => {
  expect(isFullyBooked({ orderRead: true, nextAt: null, slotMap: {} })).toBe(true);
  expect(isFullyBooked({ orderRead: true, nextAt: null, slotMap: null })).toBe(false);
  expect(isFullyBooked({ orderRead: false, nextAt: null, slotMap: {} })).toBe(false);
  expect(isFullyBooked({ orderRead: true, nextAt: '2027-01-01T05:00:00Z', slotMap: {} })).toBe(false);
  expect(isFullyBooked({ orderRead: true, nextAt: null, slotMap: { '2026-12-31': [{}] } })).toBe(false);
});

it('the WhatsApp message names the therapist', () => {
  expect(tellMeText('Meera Nair')).toContain('Meera Nair');
});
