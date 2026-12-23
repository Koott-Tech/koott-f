jest.mock('../../../../lib/api/staff', () => ({ adminApi: {}, sessionsApi: {} }));

import { buildCompletionReport } from '../forms/CompleteSessionForm';
import { validateEdit } from '../forms/EditBookingForm';
import { rescheduleBody, validateReschedule } from '../forms/RescheduleForm';
import { transferBody, validateTransfer } from '../forms/TransferForm';
import { bookNextTarget } from '../forms/BookNextForm';
import { bookNextDuration, endTime12, joinTime, rescheduleDuration, splitTime, transferDuration, withSeconds } from '../forms/formUtils';
import { bookNextGrid } from '../forms/BookNextForm';
import { kindForPackageType } from '../forms/FreeTimes';
import { kindForPackageType as financeKind } from '../../AdminFreeTimes';
import {
  generatePassword,
  manualInitialValues,
  manualPath,
  newClientBody,
  packageCountFor,
  packageUpfrontBody,
  recordPackageBody,
  resolveSessionType,
  singleBookingBody,
  validateManual,
} from '../forms/manualBooking';

describe('time helpers', () => {
  test('split and join 12-hour parts', () => {
    expect(splitTime('13:05')).toEqual({ hour: '01', minute: '05', ampm: 'PM' });
    expect(splitTime('00:30:00')).toEqual({ hour: '12', minute: '30', ampm: 'AM' });
    expect(joinTime('12', '00', 'AM')).toBe('00:00');
    expect(joinTime('07', '45', 'PM')).toBe('19:45');
    expect(joinTime('', '45', 'PM')).toBe('');
    expect(withSeconds('9:5')).toBe('09:05:00');
    expect(endTime12('23:30', 80)).toBe('12:50 AM');
  });
  test('transfer length follows the old rule', () => {
    expect(transferDuration({ session_type: 'couple' })).toBe(80);
    expect(transferDuration({ session_type: 'discovery' })).toBe(30);
    expect(transferDuration({ start_time: '2026-01-01T10:00:00Z', end_time: '2026-01-01T10:45:00Z' })).toBe(45);
  });

  // Story 5.8: the length goes to koott-b (the calendar entry), so it is the session's own.
  test.each([
    ['psychiatry_15', 15], ['psychiatry_30_package_3', 30], ['couple_package_3', 80],
    ['cs_init_parent', 60], ['cs_init_child', 90], ['cs_init_family', 120], ['cs_fu_1_family', 90],
    ['package_3', 50], ['individual', 50],
  ])('a session of %s is moved, transferred and booked again at %i minutes', (package_type, minutes) => {
    const session = { session_type: 'package', package: { package_type } };
    expect([rescheduleDuration(session), transferDuration(session), bookNextDuration(session)]).toEqual([minutes, minutes, minutes]);
  });
  test('a session\'s own start and end still come first', () => {
    const session = { start_time: '2026-01-01T10:00:00Z', end_time: '2026-01-01T10:45:00Z', package: { package_type: 'cs_init_child' } };
    expect([rescheduleDuration(session), transferDuration(session)]).toEqual([45, 45]);
  });

  test.each([['the Bookings forms', kindForPackageType], ['the finance window', financeKind]])('%s ask for the free times of the session booked', (_l, kindOf) => {
    expect(kindOf('cs_init_child', 'individual')).toBe('cs_init_child');
    expect(kindOf('psychiatry_15_package_3')).toBe('psychiatry_15');
    expect(kindOf('couple_package_3')).toBe('couple');
    expect(kindOf(undefined, 'couple')).toBe('couple');
    expect(kindOf('package_3', 'package')).toBe('individual');
    expect(kindOf()).toBe('individual');
  });

  test('the next session of a package: its own free times at its own length, couple times when staff ask for 80 or more', () => {
    const child = { session_type: 'package', package: { package_type: 'cs_init_child' } };
    expect(bookNextGrid(child, 90)).toBe('cs_init_child');
    expect(bookNextGrid(child, 80)).toBe('couple');
    const parent = { session_type: 'package', package: { package_type: 'cs_init_parent' } };
    expect(bookNextGrid(parent, 60)).toBe('cs_init_parent');
    expect(bookNextGrid({ session_type: 'package', package: { package_type: 'couple_package_3' } }, 80)).toBe('couple');
    expect(bookNextGrid({ session_type: 'package', package: { package_type: 'package_3' } }, 50)).toBe('individual');
  });
});

test('completion report: the headings the drawer reads back', () => {
  const text = buildCompletionReport({
    report: ' clinical ',
    message_to_operations: 'Refund pending',
    client_opening_statement: 'Stressed',
    attachments: [{ filename: 'a.pdf', url: 'https://x/a.pdf' }],
  });
  expect(text).toBe(
    'clinical\n\n--- Message to Operations ---\nRefund pending\n\n--- Client Opening Statement ---\nStressed\n\n--- Operation Attachments ---\n- [a.pdf]: https://x/a.pdf',
  );
  expect(buildCompletionReport({})).toBe('');
});

describe('reschedule', () => {
  const noShow = { id: 's1', status: 'no_show' };
  test('date and time are required; a no-show fee needs its proof', () => {
    expect(validateReschedule({ date: '', time: '' }, { status: 'booked' })).toEqual({ date: 'Pick a date.', time: 'Pick a time.' });
    expect(validateReschedule({ date: 'd', time: 't', fee_amount: '500', fee_method: 'upi', fee_receipt: null }, noShow)).toEqual({
      fee_receipt: 'Upload the payment screenshot for the no-show fee.',
    });
    expect(validateReschedule({ date: 'd', time: 't', fee_amount: '', fee_receipt: null }, noShow)).toEqual({});
  });
  test('the body sends the fee only for a charged no-show', () => {
    const v = { date: '2099-02-01', time: '15:30', fee_amount: '500', fee_method: 'upi', fee_receipt: { url: 'u' } };
    expect(rescheduleBody(v, noShow)).toEqual({
      new_date: '2099-02-01',
      new_time: '15:30:00',
      reason: 'Admin rescheduled',
      status_was: 'no_show',
      noshow_fee_amount: 500,
      noshow_fee_method: 'upi',
      noshow_fee_receipt_url: 'u',
    });
    expect(rescheduleBody(v, { status: 'booked' })).toEqual({ new_date: '2099-02-01', new_time: '15:30:00', reason: 'Admin rescheduled', status_was: 'booked' });
  });
});

describe('transfer', () => {
  test('validates the therapist, the new time and the proof', () => {
    expect(validateTransfer({ psychologist_id: '', change_time: true, date: '', time: '' })).toEqual({
      psychologist_id: 'Pick the new therapist.',
      date: 'Pick a date.',
      time: 'Pick a time.',
    });
    expect(validateTransfer({ psychologist_id: 'p2', update_payment: true, fee_amount: '200' }).fee_receipt).toBeTruthy();
  });
  test('the body carries the fee (now sent through to the server)', () => {
    expect(
      transferBody({
        psychologist_id: 'p2',
        duration: '50',
        change_time: true,
        date: '2099-01-02',
        time: '11:00',
        update_payment: true,
        fee_amount: '200',
        fee_method: 'cash',
        fee_receipt: { url: 'r' },
      }),
    ).toEqual({
      new_psychologist_id: 'p2',
      new_duration: 50,
      new_date: '2099-01-02',
      new_time: '11:00',
      transfer_fee_amount: 200,
      transfer_fee_method: 'cash',
      transfer_fee_receipt_url: 'r',
    });
  });
});

test('edit: the required boxes, and a therapist’s amount below 0', () => {
  const v = { psychologist_id: 'p1', client_id: 'c1', scheduled_date: '2099-01-01', scheduled_time: '10:00', status: 'booked', therapist_commission: '900' };
  expect(Object.values(validateEdit(v)).filter(Boolean)).toEqual([]);
  expect(validateEdit({ ...v, client_id: '' }).client_id).toBe('Pick a client.');
  expect(validateEdit({ ...v, therapist_commission: '0' }).therapist_commission).toBeNull();
  expect(validateEdit({ ...v, therapist_commission: '-0.01' }).therapist_commission).toBe('Enter 0 or more.');
});

test('book next: from a booking or a packages-view row', () => {
  const t = bookNextTarget({
    client_id: 'c1',
    package_id: 'k1',
    package_group_id: 'g1',
    psychologist: [{ id: 'p1', first_name: 'Ravi', last_name: 'Rao' }],
    client: { first_name: 'Asha', last_name: '' },
    package: { package_type: 'package_6', total_sessions: 6, completed_sessions: 2 },
  });
  expect(t).toMatchObject({ clientId: 'c1', packageId: 'k1', packageGroupId: 'g1', psychologistId: 'p1', clientName: 'Asha', therapistName: 'Ravi Rao' });
  expect(t.progress).toBe('Package: 2/6 done, 4 left');
});

describe('new booking / add record', () => {
  const base = {
    ...manualInitialValues('2026-12-07'),
    client_id: 'c1',
    psychologist_id: 'p1',
    amount: '1500',
    receipt: { url: 'r', name: 'r.png' },
  };

  test('package sizes and custom types', () => {
    expect(packageCountFor('package_6')).toBe(6);
    expect(packageCountFor('package_custom', '5')).toBe(5);
    expect(resolveSessionType('couple_package_custom', '4')).toBe('couple_package_4');
    expect(resolveSessionType('individual')).toBe('individual');
  });

  test('a single booking needs a date, time and screenshot; a record doesn’t need the screenshot', () => {
    expect(validateManual({ ...base, receipt: null }, { recordOnly: false })).toEqual({
      receipt: 'Upload the payment screenshot.',
      date: 'Pick a date.',
      time: 'Pick a time.',
    });
    expect(validateManual({ ...base, receipt: null, date: 'd', time: 't' }, { recordOnly: true })).toEqual({});
    expect(validateManual({ ...base, amount: '0', date: 'd', time: 't' }, { recordOnly: false }).amount).toBe('Enter a valid amount.');
  });

  test('a new client needs email, first name, code and phone', () => {
    const v = { ...base, client_mode: 'new', client_id: '', new_email: 'bad', date: 'd', time: 't' };
    expect(validateManual(v, { recordOnly: false })).toEqual({
      new_email: 'Enter a valid email address.',
      new_first_name: 'Enter a first name.',
      new_phone: 'Enter a phone number.',
    });
    expect(newClientBody({ ...v, new_email: ' A@B.co ', new_first_name: 'Asha', new_phone: '987', new_country_code: '+91' }, 'pw')).toEqual({
      email: 'a@b.co',
      password: 'pw',
      first_name: 'Asha',
      last_name: '',
      phone_number: '+91987',
    });
  });

  test('all package sessions upfront: every slot, and no two the same', () => {
    const v = {
      ...base,
      session_type: 'package_3',
      schedule_all: true,
      schedules: [
        { date: '2099-01-01', time: '10:00' },
        { date: '2099-01-01', time: '10:00' },
        { date: '2099-01-03', time: '' },
      ],
    };
    expect(manualPath(v, { recordOnly: false })).toBe('packageUpfront');
    expect(validateManual(v, { recordOnly: false }).schedules).toBe('Pick a date and time for all 3 sessions.');
    v.schedules[2].time = '11:00';
    expect(validateManual(v, { recordOnly: false }).schedules).toMatch(/same date and time/);
    v.schedules[1].date = '2099-01-02';
    expect(validateManual(v, { recordOnly: false })).toEqual({});
    expect(packageUpfrontBody({ ...v, duration: '50', commission: '' }, 'c9')).toMatchObject({
      client_id: 'c9',
      session_type: 'package_3',
      schedules: [{ date: '2099-01-01', time: '10:00:00' }, { date: '2099-01-02', time: '10:00:00' }, { date: '2099-01-03', time: '11:00:00' }],
      amount: 1500,
      therapist_commission: 0,
      duration_minutes: 50,
    });
  });

  test('a package record: total, rows and body', () => {
    const v = { ...base, session_type: 'package_6', record_total: '1', records: [{ date: 'd', time: '10:00', status: 'completed' }, { date: '', time: '', status: 'no_show' }] };
    expect(manualPath(v, { recordOnly: true })).toBe('recordPackage');
    expect(validateManual(v, { recordOnly: true })).toEqual({
      record_total: 'You’re recording 2 sessions but the package has only 1.',
      records: 'Fill in a date and time for every session record.',
    });
    expect(recordPackageBody({ ...v, record_total: '6', payment_method: 'razorpay_link', gateway_fee: '30' })).toMatchObject({
      total_sessions: 6,
      total_amount: 1500,
      gateway_fee: 30,
      records: [{ scheduled_date: 'd', scheduled_time: '10:00', status: 'completed' }, { scheduled_date: '', scheduled_time: '', status: 'no_show' }],
    });
  });

  test('one session: booking vs record body', () => {
    const v = { ...base, date: '2099-01-01', time: '10:00', meet_link: ' https://meet ', status: 'completed', duration: 'auto' };
    expect(singleBookingBody(v, 'c1', { recordOnly: false })).toEqual({
      client_id: 'c1',
      psychologist_id: 'p1',
      package_id: null,
      session_type: 'individual',
      session_stage: 'first',
      scheduled_date: '2099-01-01',
      scheduled_time: '10:00',
      amount: 1500,
      payment_received_date: '2026-12-07',
      payment_method: 'upi',
      gateway_fee: undefined,
      receipt_url: 'r',
      therapist_commission: 0,
      notes: null,
      duration_minutes: undefined,
    });
    expect(singleBookingBody(v, 'c1', { recordOnly: true })).toMatchObject({ meet_link: 'https://meet', status: 'completed' });
  });

  test('generated passwords meet the policy', () => {
    for (let i = 0; i < 20; i += 1) {
      const pw = generatePassword();
      expect(pw).toHaveLength(14);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[2-9]/);
      expect(pw).toMatch(/[!@#$%^&*]/);
    }
  });
});
