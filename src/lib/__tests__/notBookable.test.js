import { NO_LONGER_TEXT, NOT_BOOKABLE_TEXT, bookingRefusal, canUsePaid, isBookable } from '@/lib/notBookable';

// Story 2.4: when a booking cannot be made, and in which of koott-b's two sentences.
const HIDDEN = { bookable: false, can_use_paid: true };
const LEFT = { bookable: false, can_use_paid: false };

test.each([
  ['a bookable therapist, new', { bookable: true, can_use_paid: true }, false, null],
  ['a record without the flags (an older koott-b)', {}, false, null],
  ['hidden, new', HIDDEN, false, { text: NOT_BOOKABLE_TEXT, paid: false }],
  ['hidden, paid already', HIDDEN, true, null],
  ['switched off, new', LEFT, false, { text: NOT_BOOKABLE_TEXT, paid: false }],
  ['switched off, paid already', LEFT, true, { text: NO_LONGER_TEXT, paid: true }],
  ['the public card of someone switched off, paid already', { bookable: false }, true, { text: NO_LONGER_TEXT, paid: true }],
  ['nobody read yet', null, true, null],
])('%s', (_, therapist, paid, answer) => {
  expect(bookingRefusal(therapist, paid)).toEqual(answer);
});

test('a missing flag means bookable', () => {
  expect([isBookable({}), isBookable({ bookable: false }), canUsePaid({}), canUsePaid({ bookable: false })]).toEqual([true, false, true, false]);
});
