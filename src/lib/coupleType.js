/**
 * The session type choice of the two staff edit forms (EditBookingForm and finance's
 * AdminEditSessionModal; story 5.3, production d936c72 and a175fba). A couple package has no
 * session type of its own: koott-b keeps it as `couple` with a session_count above 1, and pays
 * the couple package rate by those two. So it is a choice of its own here, saved as those two.
 */

export const COUPLE_PACKAGE_3 = 'couple_package_3';
export const COUPLE_PACKAGE_CUSTOM = 'couple_package_custom';

/** The choices after "Couple", worded as in New booking. */
export const COUPLE_PACKAGE_OPTIONS = [
  { value: COUPLE_PACKAGE_3, label: 'Couple package of 3' },
  { value: COUPLE_PACKAGE_CUSTOM, label: 'Couple package of… (custom)' },
];

const isCouplePackage = (choice) => choice === COUPLE_PACKAGE_3 || choice === COUPLE_PACKAGE_CUSTOM;

/** Which choice a session type and its number of sessions are. */
export function typeChoiceOf({ session_type, session_count }) {
  if (session_type !== 'couple' || !(Number(session_count) > 1)) return session_type || '';
  return Number(session_count) === 3 ? COUPLE_PACKAGE_3 : COUPLE_PACKAGE_CUSTOM;
}

/**
 * A choice picked: { type_choice, session_type, session_count }. The one the session was loaded
 * with brings back what was loaded, so a look at another one changes nothing. "Couple" is one
 * session, and so is a single session picked after a couple package.
 */
export function pickTypeChoice(choice, values, loaded) {
  if (choice === typeChoiceOf(loaded)) {
    return { type_choice: choice, session_type: loaded.session_type, session_count: loaded.session_count };
  }
  const count = values.session_count;
  const many = Number(count) > 1;
  if (choice === COUPLE_PACKAGE_3) return { type_choice: choice, session_type: 'couple', session_count: '3' };
  if (choice === COUPLE_PACKAGE_CUSTOM) {
    return { type_choice: choice, session_type: 'couple', session_count: many && Number(count) !== 3 ? count : '' };
  }
  const single = choice === 'couple' || (isCouplePackage(values.type_choice) && choice !== 'package');
  return { type_choice: choice, session_type: choice, session_count: single && many ? '1' : count };
}

/** The number of sessions typed: beside a couple's session it says which of the choices it is. */
export function typeSessionCount(session_count, values) {
  if (values.session_type !== 'couple' || values.type_choice === COUPLE_PACKAGE_CUSTOM) return { session_count };
  const choice = typeChoiceOf({ session_type: 'couple', session_count });
  // Emptied, or on the way to another number: still the package that was picked.
  return { session_count, type_choice: isCouplePackage(values.type_choice) && !isCouplePackage(choice) ? COUPLE_PACKAGE_CUSTOM : choice };
}

/** A couple package needs its number of sessions, 2 or more; else null. */
export const coupleCountError = ({ type_choice, session_count }) => (
  isCouplePackage(type_choice) && !(Number.isInteger(Number(session_count)) && Number(session_count) > 1)
    ? 'Enter 2 or more sessions for a couple package.'
    : null
);
