import { pickStatus } from '@/lib/cancelledPrice';
import { sessionChanged, sessionChanges, sessionValues, therapistAmountNote } from '@/lib/sessionEdit';

const SESSION = {
  id: 's1', psychologist_id: 'p1', client_id: 'c1', scheduled_date: '2099-01-01', scheduled_time: '10:00:00', original_scheduled_date: null, status: 'booked',
  price: 0, therapist_commission: 900, notes: 'n', session_notes: null, package_group_id: 'g1', session_count: 3,
  payment: { payment_method: 'UPI Payment', transaction_id: 't1', razorpay_order_id: null, razorpay_payment_id: 'r1' },
};
const send = (change, session = SESSION) => sessionChanges({ ...sessionValues(session), ...change }, session);

test('values from the session: a price of 0 stays 0, a missing one is empty', () => {
  expect(sessionValues(SESSION)).toMatchObject({ psychologist_id: 'p1', scheduled_time: '10:00', price: '0', payment_method: 'UPI Payment', original_scheduled_date: '2099-01-01' });
  expect(sessionValues({ ...SESSION, price: null }).price).toBe('');
});

test('nothing changed, nothing sent; text only when it is another', () => {
  expect(send({})).toEqual({});
  expect(send({ notes: ' n ', price: '0.00' })).toEqual({});
  expect(send({ notes: '  ', price: '700', therapist_commission: '' })).toEqual({ notes: null, price: 700, therapist_commission: null });
});

test.each(['no_show', 'completed', 'cancelled', 'booked'])('a %s session keeps its status when its date or its time is corrected', (status) => {
  const s = { ...SESSION, status, original_scheduled_date: '2098-12-01' };
  expect(send({ scheduled_date: '2099-01-02' }, s)).toEqual({ scheduled_date: '2099-01-02', scheduled_time: '10:00', status, status_was: status });
  expect(send({ scheduled_time: '11:00' }, s)).toEqual({ scheduled_date: '2099-01-01', scheduled_time: '11:00', status, status_was: status });
});

test('every status goes with the one that was loaded', () => {
  expect(send({ status: 'no_show' })).toEqual({ status: 'no_show', status_was: 'booked' });
  expect(send({ status: 'booked', scheduled_date: '2099-01-02' }, { ...SESSION, status: 'no_show', original_scheduled_date: '2099-01-01' }))
    .toEqual({ status: 'booked', status_was: 'no_show', scheduled_date: '2099-01-02', scheduled_time: '10:00' });
});

test.each(['summary', 'session_notes', 'session_summary', 'report'])('a changed %s goes with the status that was loaded, unless the text itself did not load', (key) => {
  const loaded = { ...SESSION, summary: null, session_notes: null, session_summary: null, report: null };
  expect(send({ [key]: 'new' }, loaded)).toEqual({ [key]: 'new', status_was: 'booked' });
  expect(send({ [key]: '' }, { ...loaded, status: 'completed', [key]: 'old' })).toEqual({ [key]: null, status_was: 'completed' });
  const { [key]: _out, ...without } = loaded;
  expect(send({ [key]: 'new' }, without)).toEqual({ [key]: 'new' });
  expect(send({ notes: 'other' }, loaded)).toEqual({ notes: 'other' });
});

test('the original date: on a first move the date it had, on a later one nothing, else only as typed, never empty', () => {
  expect(send({ scheduled_date: '2099-01-02' }).original_scheduled_date).toBe('2099-01-01');
  expect(send({ scheduled_date: '2099-01-02' }, { ...SESSION, original_scheduled_date: '2098-12-01' })).not.toHaveProperty('original_scheduled_date');
  expect(send({ original_scheduled_date: '2098-12-30' })).toEqual({ original_scheduled_date: '2098-12-30' });
  expect(send({ original_scheduled_date: '' })).toEqual({});
  expect(send({ original_scheduled_date: '', scheduled_date: '2099-01-02' })).not.toHaveProperty('original_scheduled_date');
});

describe('the original date when the date is changed', () => {
  const move = (status, original, typed = {}) => {
    const { original_scheduled_date: _out, ...bare } = SESSION;
    const s = { ...bare, status, ...(original === undefined ? {} : { original_scheduled_date: original }) };
    return send({ scheduled_date: '2099-01-02', ...typed }, s);
  };
  const LIVE = ['booked', 'scheduled', 'confirmed', 'reschedule_requested', 'rescheduled'];
  const OVER = ['no_show', 'completed', 'cancelled', 'refund_request', 'refunded'];

  test.each(LIVE)('%s: a first move sends the date it had', (status) => {
    expect(move(status, null)).toEqual({ scheduled_date: '2099-01-02', scheduled_time: '10:00', status, status_was: status, original_scheduled_date: '2099-01-01' });
  });
  test.each(OVER)('%s: a changed date is a correction, no original date goes along', (status) => {
    expect(move(status, null)).toEqual({ scheduled_date: '2099-01-02', scheduled_time: '10:00', status, status_was: status });
  });
  test.each([...LIVE, ...OVER])('%s: nothing when it has one already, or when it did not load', (status) => {
    expect(move(status, '2098-12-01')).not.toHaveProperty('original_scheduled_date');
    expect(move(status, undefined)).not.toHaveProperty('original_scheduled_date');
  });
  test.each([...LIVE, ...OVER])('%s: a typed one is always sent', (status) => {
    [null, '2098-12-01', undefined].forEach((original) => {
      expect(move(status, original, { original_scheduled_date: '2098-11-11' }).original_scheduled_date).toBe('2098-11-11');
    });
  });
  test('it is the status it was loaded with that counts, not the one picked', () => {
    expect(move('no_show', null, { status: 'booked' })).not.toHaveProperty('original_scheduled_date');
    expect(move('booked', null, { status: 'no_show' }).original_scheduled_date).toBe('2099-01-01');
  });
});

test('what did not load is not sent, whatever else is changed', () => {
  // A row of the list: no notes, no payment, no original date, no status.
  const row = { id: 's1', psychologist_id: 'p1', client_id: 'c1', scheduled_date: '2099-01-01', scheduled_time: '10:00:00', price: 1000 };
  expect(send({ scheduled_date: '2099-01-02' }, row)).toEqual({ scheduled_date: '2099-01-02', scheduled_time: '10:00' });
  expect(send({ price: '1200' }, row)).toEqual({ price: 1200 });
  expect(send({ transaction_id: 'T9' }, row)).toEqual({ transaction_id: 'T9' });
});

test('one payment id goes alone, emptied too, and a method only when one was picked', () => {
  expect(send({ transaction_id: 't2' })).toEqual({ transaction_id: 't2' });
  expect(send({ razorpay_payment_id: '' })).toEqual({ razorpay_payment_id: null });
  expect(send({ payment_method: 'upi' })).toEqual({ payment_method: 'upi' });
});

test('another therapist is told', () => {
  expect(send({ psychologist_id: 'p2' })).toEqual({ psychologist_id: 'p2', notify_doctor: true });
});

test('another therapist: the note when the saved amount is not the one in the box', () => {
  const v = { ...sessionValues(SESSION), psychologist_id: 'p2' };
  expect(therapistAmountNote(v, SESSION, { therapist_commission: null })).toBe('The therapist’s amount was ₹900 in the form. It is now worked out from the new therapist’s rate.');
  expect(therapistAmountNote(v, SESSION, { therapist_commission: 700 })).toMatch(/was ₹900 in the form\. It is now ₹700\./);
  expect(therapistAmountNote(v, SESSION, { therapist_commission: '900.00' })).toBe('');
  expect(therapistAmountNote(v, SESSION, {})).toBe('');
  expect(therapistAmountNote(sessionValues(SESSION), SESSION, { therapist_commission: null })).toBe(''); // the same therapist
  const { therapist_commission: _left, ...unloaded } = SESSION;
  expect(therapistAmountNote({ ...sessionValues(unloaded), psychologist_id: 'p2' }, unloaded, { therapist_commission: 700 })).toBe('');
});

test('only that 409 is a session changed meanwhile', () => {
  expect(sessionChanged({ status: 409, code: 'SESSION_CHANGED' })).toBe(true);
  ['SESSION_COMPLETED', 'SESSION_PAID_OUT'].forEach((code) => expect(sessionChanged({ status: 409, code })).toBe(false));
});

test('loaded as cancelled, another status and back: the stored price stays', () => {
  const play = (...steps) => steps.reduce((v, s) => ({ ...v, ...pickStatus(v, s, 'cancelled') }), { price: '2000', price_before: null });
  expect(play('booked', 'cancelled').price).toBe('2000');
  expect(play('refund_request').price).toBe('0');
  expect(play('refund_request', 'cancelled').price).toBe('2000');
});
