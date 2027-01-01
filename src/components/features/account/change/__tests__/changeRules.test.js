/** @jest-environment node */
// Story 5.2: the rules the change sheet moves out of ClientDashboard, RescheduleModal,
// UpdateSheet, LateSheet and SwitchSheet. Every time is India's (sessions are stored
// IST), so each case runs with the machine's zone set to UTC, America/Los_Angeles and
// Asia/Kolkata; the 24-hour edge is checked at exactly 24.0 hours and near India's
// midnight. Only koott-b's own codes lead to the late step; a dropped connection or a
// timeout never does.
import { ApiError } from '@/lib/api/errors';
import {
  TEAM_CODES, approvalReason, attendText, cancelLabel, firstStep, hoursToStart, isAssessment, isPackageSession,
  isSlotTaken, kindOfMenuKey, lateCopy, lateFor, extraFor, tooLateCopy, needsApproval, opsText, requestLabel, rescheduleBody,
  sessionLine, slotKindOf, switchBody, switchKindOf, teamCode, withinChangeWindow,
} from '../changeRules';

const HOUR = 3_600_000;
const at = (iso) => Date.parse(iso);
const session = (o = {}) => ({
  id: 's1',
  status: 'booked',
  scheduled_date: '2026-12-10',
  scheduled_time: '18:00:00',
  psychologist_id: 'p1',
  psychologist: { id: 'p1', first_name: 'Meera', last_name: 'Nair' },
  ...o,
});
// Tue 8 Dec 2026, 10:00 IST: the fixtures' now.
const NOW = at('2026-12-08T10:00:00+05:30');
/** The IST scheduled_date / scheduled_time of an instant (sessions are stored IST). */
const ist = (ms) => {
  const d = new Date(ms + 330 * 60_000).toISOString();
  return { scheduled_date: d.slice(0, 10), scheduled_time: `${d.slice(11, 19)}` };
};

const ZONES = ['UTC', 'America/Los_Angeles', 'Asia/Kolkata'];
const realTz = process.env.TZ;

describe.each(ZONES)('with the machine in %s', (zone) => {
  beforeAll(() => { process.env.TZ = zone; });
  afterAll(() => { process.env.TZ = realTz; });

  test('hours to the start are counted from the IST date and time', () => {
    expect(hoursToStart(session(), NOW)).toBe(56);
    expect(hoursToStart(session({ scheduled_date: null }), NOW)).toBeNull();
  });

  test('exactly 24.0 hours before: the client\'s own change, with no approval (story 5.8)', () => {
    const s = session({ scheduled_date: '2026-12-09', scheduled_time: '10:00:00' });
    expect(hoursToStart(s, NOW)).toBe(24);
    expect(lateFor('cancel', s, NOW)).toBe(false);
    expect(firstStep('cancel', s, NOW)).toEqual({ step: 'cancel' });
    expect(firstStep('reschedule', s, NOW)).toEqual({ step: 'time' });
    expect(needsApproval(s, NOW)).toBe(false);
    expect(approvalReason(s, NOW)).toBe('');
  });

  test('one minute over 24 hours: the client\'s own change too', () => {
    const s = session({ scheduled_date: '2026-12-09', scheduled_time: '10:01:00' });
    expect(firstStep('cancel', s, NOW)).toEqual({ step: 'cancel' });
    expect(firstStep('reschedule', s, NOW)).toEqual({ step: 'time' });
    expect(needsApproval(s, NOW)).toBe(false);
  });

  test('one minute under 24 hours: the late step for every kind', () => {
    const s = session({ scheduled_date: '2026-12-09', scheduled_time: '09:59:00' });
    for (const kind of ['cancel', 'reschedule', 'switch']) {
      expect(lateFor(kind, s, NOW)).toBe(true);
      expect(firstStep(kind, s, NOW)).toEqual({ step: 'late', kind });
    }
  });

  // H99: the late step's "Less than 24 hours to go" shows only inside koott-b's change
  // window (CLIENT_CHANGE_HOURS, default 24: hours < 24), never for a session days away
  // that is the team's for another reason (a package switch, NEEDS_TEAM).
  test('the late label shows only inside the change window (H99)', () => {
    const away = (h) => session(ist(NOW + h * HOUR));
    const label = (kind, s) => lateCopy(kind, { within: withinChangeWindow(s, NOW) }).label;
    for (const kind of ['reschedule', 'switch']) {
      expect(label(kind, away(72))).toBe('');
      expect(label(kind, away(10))).toBe('Less than 24 hours to go');
      expect(label(kind, away(24))).toBe('');
      expect(label(kind, away(24 - 1 / 60))).toBe('Less than 24 hours to go');
    }
    expect(withinChangeWindow(away(24), NOW)).toBe(false);
    expect(withinChangeWindow(session({ scheduled_date: null }), NOW)).toBe(false);
    // The other words stay as they are, days away too.
    expect(lateCopy('switch', { within: false })).toEqual({
      title: 'Change therapist', label: '',
      body: 'Your session is less than 24 hours away, so the therapist can\'t be changed here.',
    });
  });

  test('near India\'s midnight: 00:30 IST the next day is 24 h from 00:30 IST today, whatever the machine zone', () => {
    const now = at('2026-12-08T00:30:00+05:30'); // 19:00 UTC on 7 Dec; 11:00 on 7 Dec in Los Angeles
    const s = session({ scheduled_date: '2026-12-09', scheduled_time: '00:30:00' });
    expect(hoursToStart(s, now)).toBe(24);
    expect(lateFor('reschedule', s, now)).toBe(false);
    expect(lateFor('reschedule', s, now + 60_000)).toBe(true);
    expect(sessionLine(s)).toBe('Meera Nair · Wed, 9 Dec 2026 · 12:30 am');
  });

  test('the words carry India\'s day and time (today\'s formats)', () => {
    expect(sessionLine(session())).toBe('Meera Nair · Thu, 10 Dec 2026 · 6:00 pm');
    expect(opsText('cancel', session())).toBe("Hi Koott, I'd like to cancel my session with Meera Nair on Thu, 10 Dec 2026 at 6:00 pm.");
    expect(opsText('switch', session())).toBe("Hi Koott, I'd like to change the therapist for my session with Meera Nair on Thu, 10 Dec 2026 at 6:00 pm.");
    expect(attendText(session())).toBe("Hi Koott, I'd like to change how I attend my session with Meera Nair on Thu, 10 Dec 2026 at 6:00 PM.");
    // September is "Sept", as ClientDashboard wrote it.
    expect(sessionLine(session({ scheduled_date: '2026-09-03', scheduled_time: '09:05:00' }))).toBe('Meera Nair · Thu, 3 Sept 2026 · 9:05 am');
  });

  test('too late: why, per kind, with the therapist by name, never a pronoun', () => {
    const irene = { psychologist: { first_name: 'Irene', last_name: 'Cherian' } };
    expect(tooLateCopy('cancel', irene)).toEqual({
      title: 'It’s too close to cancel',
      body: 'Your session is less than 24 hours away and Irene has kept the time for you, so it can’t be cancelled or refunded.',
    });
    expect(tooLateCopy('reschedule', { psychologist: { name: 'Dr. Meera Nair' } }).body).toContain('Meera has kept the time for you, so it can’t be moved.');
    expect(tooLateCopy('switch', {}).body).toContain('your therapist has kept');
  });

  test('what another therapist costs more: an individual session only, against what was paid', () => {
    expect(extraFor({ price: 1300, amount: 1100 }, { price: 1300 })).toBe(200);
    expect(extraFor({ price: 1100 }, { price: 1100 })).toBe(0);
    expect(extraFor({ price: 1100 }, { price: 2000, individual_session_price: 900 })).toBe(-200);
    expect(extraFor({ price: 1100, session_type: 'couple' }, { price: 1100 })).toBeNull();
    expect(extraFor({ price: 1100 }, {})).toBeNull();
    expect(extraFor({ price: 0 }, { price: 1100 })).toBeNull();
  });
});

describe('where a change starts', () => {
  test('24 hours or more: reschedule picks a time, cancel explains the rule, switch lists therapists', () => {
    expect(firstStep('reschedule', session(), NOW)).toEqual({ step: 'time' });
    expect(firstStep('cancel', session(), NOW)).toEqual({ step: 'cancel' });
    expect(firstStep('switch', session(), NOW)).toEqual({ step: 'switch' });
  });

  test('a request of that kind already with the team opens the late step, whatever the time', () => {
    const s = session({ change_request: { kind: 'reschedule', requested_at: '2026-12-07T10:00:00Z' } });
    expect(firstStep('reschedule', s, NOW)).toEqual({ step: 'late', kind: 'reschedule' });
    expect(firstStep('cancel', s, NOW)).toEqual({ step: 'cancel' });
  });

  test('a session from a package goes to the team for a switch, with today\'s reason', () => {
    for (const s of [session({ package_group_id: 'g1' }), session({ session_count: 3 }), session({ session_type: 'package_3' })]) {
      expect(isPackageSession(s)).toBe(true);
      expect(firstStep('switch', s, NOW)).toEqual({
        step: 'late', kind: 'switch', reason: 'This session is part of a package with your therapist, so our team needs to arrange the switch.',
      });
    }
    expect(isPackageSession(session())).toBe(false);
  });

  test('assessment rows only offer WhatsApp to Operations (H83)', () => {
    expect(isAssessment(session({ type: 'assessment' }))).toBe(true);
    expect(isAssessment(session({ session_type: 'free_assessment' }))).toBe(true);
    for (const kind of ['reschedule', 'cancel', 'switch']) {
      expect(firstStep(kind, session({ type: 'assessment' }), NOW)).toEqual({ step: 'choices' });
    }
  });

  test('the ⋮ menu keys map to the three kinds; anything else opens the choices', () => {
    expect(kindOfMenuKey('reschedule')).toBe('reschedule');
    expect(kindOfMenuKey('change-therapist')).toBe('switch');
    expect(kindOfMenuKey('cancel')).toBe('cancel');
    expect(kindOfMenuKey('calendar')).toBeNull();
    expect(kindOfMenuKey(undefined)).toBeNull();
  });
});

describe('approval (koott-b decides; the sheet says why, in today\'s words)', () => {
  test('a second reschedule needs approval; the reason names it', () => {
    const s = session({ reschedule_count: 1 });
    expect(needsApproval(s, NOW)).toBe(true);
    expect(approvalReason(s, NOW)).toBe('This reschedule requires admin approval because this is your 2nd or more reschedule.');
  });
  test('both reasons at once', () => {
    const s = session({ reschedule_count: 2, scheduled_date: '2026-12-09', scheduled_time: '09:59:00' });
    expect(approvalReason(s, NOW)).toBe('This reschedule requires admin approval because the session is within 24 hours AND this is your 2nd or more reschedule.');
  });
  test('exactly 24 hours ahead only the second reschedule is a reason', () => {
    const s = session({ reschedule_count: 1, scheduled_date: '2026-12-09', scheduled_time: '10:00:00' });
    expect(approvalReason(s, NOW)).toBe('This reschedule requires admin approval because this is your 2nd or more reschedule.');
  });
  test('a first reschedule more than 24 hours ahead goes straight through', () => {
    expect(needsApproval(session(), NOW)).toBe(false);
    expect(approvalReason(session(), NOW)).toBe('');
  });
});

describe('koott-b\'s answers', () => {
  const err = (status, code, message = 'x') => new ApiError(message, { status, code });

  test('only WITHIN_24H, NEEDS_TEAM and THERAPIST_NO_LONGER_AVAILABLE lead to the late step', () => {
    expect(TEAM_CODES).toEqual(['WITHIN_24H', 'NEEDS_TEAM', 'THERAPIST_NO_LONGER_AVAILABLE']);
    for (const code of TEAM_CODES) expect(teamCode(err(409, code))).toBe(code);
    for (const code of ['network', 'timeout', 'invalid_json', 'SLOT_TAKEN', 'slot_taken', null]) {
      expect(teamCode(err(0, code))).toBeNull();
    }
    expect(teamCode(new Error('offline'))).toBeNull();
    expect(teamCode(null)).toBeNull();
  });

  test('a taken slot: 409 SLOT_TAKEN, or an older koott-b\'s 409 with no code and that message', () => {
    expect(isSlotTaken(err(409, 'SLOT_TAKEN'))).toBe(true);
    expect(isSlotTaken(err(409, null, 'That time is no longer available for this session. Please pick another slot.'))).toBe(true);
    expect(isSlotTaken(err(409, null, 'That time is no longer free. Please choose another.'))).toBe(true);
    // A change of therapist can find the overlap a step later, in other words.
    expect(isSlotTaken(err(409, null, 'The new therapist is not free then — it overlaps another booking at 7:30 PM IST. Pick another time.'))).toBe(true);
    // Moving a child specialist's session onto another one's start: a 400 today.
    expect(isSlotTaken(err(400, null, 'Selected time slot is already booked by another session'))).toBe(true);
    expect(isSlotTaken(err(400, null, 'New date and time are required'))).toBe(false);
    // The other code-less 409 (a malformed date or time) is not a taken slot.
    expect(isSlotTaken(err(409, null, 'Please pick a valid date and time.'))).toBe(false);
    expect(isSlotTaken(err(409, 'WITHIN_24H'))).toBe(false);
    expect(isSlotTaken(err(0, 'network'))).toBe(false);
    expect(isSlotTaken(err(500, null, 'That time is no longer available'))).toBe(false);
  });
});

describe('what is sent (byte for byte what /dashboard sent)', () => {
  const slot = { date: '2026-12-11', time: '19:30:00', startsAt: '2026-12-11T14:00:00.000Z', label: '7:30 PM' };
  test('reschedule: the slot\'s IST date and time, the therapist, the reason only when given', () => {
    expect(JSON.parse(JSON.stringify(rescheduleBody(session(), slot)))).toEqual({
      new_date: '2026-12-11', new_time: '19:30:00', psychologist_id: 'p1',
    });
    expect(rescheduleBody(session(), slot, 'Work trip')).toEqual({
      new_date: '2026-12-11', new_time: '19:30:00', psychologist_id: 'p1', reason: 'Work trip',
    });
  });
  test('switch: the new therapist and the slot\'s IST date and time', () => {
    expect(switchBody({ id: 'p6' }, slot)).toEqual({ psychologist_id: 'p6', new_date: '2026-12-11', new_time: '19:30:00' });
  });
  test('the slots asked for: couple or individual, as RescheduleModal asked', () => {
    expect(slotKindOf(session())).toBe('individual');
    expect(slotKindOf(session({ session_type: 'couple' }))).toBe('couple');
    expect(slotKindOf(session({ package: { package_type: 'couple_package_3' } }))).toBe('couple');
  });

  test('a psychiatrist\'s consultation moves to the free starts of its own length', () => {
    const booked = (package_type) => session({ package: { package_type } });
    expect(slotKindOf(booked('psychiatry_15'))).toBe('psychiatry_15');
    expect(slotKindOf(booked('psychiatry_15_package_3'))).toBe('psychiatry_15');
    expect(slotKindOf(booked('psychiatry_30'))).toBe('psychiatry_30');
    expect(slotKindOf(booked('package_3'))).toBe('individual');
  });

  // Story 5.8: koott-b checks a child specialist's move on that session's own starts.
  test('a child specialist\'s session moves to the free starts of its own length', () => {
    for (const type of ['cs_init_parent', 'cs_init_child', 'cs_init_family', 'cs_fu_1_parent', 'cs_fu_1_child', 'cs_fu_1_family']) {
      expect(slotKindOf(session({ package: { package_type: type } }))).toBe(type);
    }
  });

  test('a session whose answer has no package type is asked for by couple or not, never guessed', () => {
    expect(slotKindOf(session({ package: null, session_type: 'psychiatry_15' }))).toBe('individual');
    expect(slotKindOf(session({ package: { package_type: null }, session_type: 'couple' }))).toBe('couple');
  });

  test('a length staff typed is moved to the free starts of its package, the only ones koott-b takes', () => {
    expect(slotKindOf(session({ package: { package_type: 'package_3' }, session_minutes: 80 }))).toBe('individual');
    expect(slotKindOf(session({ package: { package_type: 'cs_init_child' }, session_minutes: 45 }))).toBe('cs_init_child');
  });

  test('an older couple package that names no length moves to couple starts', () => {
    for (const package_type of ['package', 'grouped', 'package_3']) {
      expect(slotKindOf(session({ package: { package_type }, session_type: 'couple' }))).toBe('couple');
      expect(slotKindOf(session({ package: { package_type }, session_type: 'package' }))).toBe('individual');
    }
  });

  test('a change of therapist asks with the type of the session booked', () => {
    const psychologist = { id: 'p6', designation: 'Psychologist' };
    const booked = (package_type) => session({ package: { package_type } });
    expect(switchKindOf(booked('package_3'), psychologist)).toBe('individual');
    expect(switchKindOf(booked('couple'), psychologist)).toBe('couple');
    expect(switchKindOf(booked('cs_fu_1_family'), psychologist)).toBe('cs_fu_1_family');
    expect(switchKindOf(booked('psychiatry_15'), { id: 'p7', designation: 'Consultant Psychiatrist' })).toBe('psychiatry_15');
  });

  // koott-b before 5.8 takes only 50-minute starts for a consultation there; after it, those still do.
  test('a consultation moved to a therapist who is no psychiatrist keeps the individual starts', () => {
    const s = session({ package: { package_type: 'psychiatry_15' } });
    expect(switchKindOf(s, { id: 'p6', designation: 'Psychologist' })).toBe('individual');
    expect(switchKindOf(s, { id: 'p6' })).toBe('individual');
  });
});

describe('today\'s words', () => {
  test('the late step', () => {
    expect(lateCopy('cancel')).toEqual({
      title: 'Cancel this session?', label: 'No refund',
      body: 'Your session is less than 24 hours away. As per our refund policy, a cancellation now is not refunded.',
    });
    expect(lateCopy('reschedule')).toEqual({
      title: 'Change date & time', label: 'Less than 24 hours to go',
      body: 'Your session is less than 24 hours away, so it can\'t be moved here.',
    });
    expect(lateCopy('switch')).toEqual({
      title: 'Change therapist', label: 'Less than 24 hours to go',
      body: 'Your session is less than 24 hours away, so the therapist can\'t be changed here.',
    });
  });
  test('the request badge and the cancel row', () => {
    expect(requestLabel(session())).toBe('');
    expect(requestLabel(session({ change_request: { kind: 'switch' } }))).toBe('Therapist change requested');
    expect(requestLabel(session({ cancel_request: { status: 'pending' } }))).toBe('Cancellation requested');
    expect(cancelLabel(session())).toBe('Cancel this session');
    expect(cancelLabel(session({ cancel_request: { status: 'pending' } }))).toBe('View cancellation request');
    expect(cancelLabel(session({ change_request: { kind: 'cancel' } }))).toBe('View cancellation request');
  });
});
