/**
 * How long a session is, and which free times to ask koott-b for when it is moved, given
 * to another therapist or followed by the next one of its package (story 5.8). The two
 * always come from here together, so the minutes shown or sent and the starts offered
 * cannot be two different sessions'. Pure: the clients', the therapists' and the staff's
 * pages use the same table, which is koott-b's own (utils/sessionMeetDuration: the length
 * of the meeting, the calendar entry and the receipt).
 */

const THERAPY = { minutes: 50, type: 'individual' };
const COUPLE = { minutes: 80, type: 'couple' };

/* A child specialist's lengths, by what the package is and who the session is with. */
const CHILD_MINUTES = {
  init: { parent: 60, child: 90, family: 120 },
  fu: { parent: 60, child: 60, family: 90 },
};

const clean = (name) => String(name || '').trim().toLowerCase();
const minutesSent = (session) => {
  const n = Number(session?.session_minutes);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/**
 * What a package's stored type says about the length, or null when it says nothing
 * (`package_3`, `package`, `grouped`, a word nobody knows). A pack of couple sessions or
 * consultations is asked for by its kind (`couple`, `psychiatry_15`), which is what koott-b
 * cuts for the pack too; one from before story 5.8 would answer the pack's own name with
 * 50-minute starts, and refuse most of them.
 */
function named(packageType) {
  const type = clean(packageType);
  const psychiatry = /^psychiatry_(15|30)(?:_package_\d+)?$/.exec(type);
  if (psychiatry) return { minutes: Number(psychiatry[1]), type: `psychiatry_${psychiatry[1]}` };
  if (type.startsWith('couple')) return COUPLE;
  const child = /^cs_(?:(init)(?:_.+)?|(fu)_[^_]+)_(parent|child|family)$/.exec(type);
  return child ? { minutes: CHILD_MINUTES[child[1] || child[2]][child[3]], type } : null;
}

/** What a session's package says, else its own session type: a couple's, or 50 minutes. */
const ownOf = (session) => named(session?.package?.package_type || session?.package_type)
  || (clean(session?.session_type).includes('couple') ? COUPLE : THERAPY);

/**
 * A session's (or a package's, `{ package_type }`) length and free times, `{ minutes, type }`.
 * The length is the one koott-b sends (`session_minutes`, which may be one staff typed);
 * without it, its package's, else 80 minutes for a couple's session and 50 for the rest.
 * The free times are the ones koott-b takes a client's move to: those of the package's own
 * type, also for a typed length. It answers 409 SLOT_TAKEN when a longer session does not
 * fit there.
 */
export function sessionLength(session) {
  const own = ownOf(session);
  return { minutes: minutesSent(session) ?? own.minutes, type: own.type };
}

/**
 * The same for the next session of a package the client holds (a row of GET /clients/packages).
 * An older package's type does not say that it is a couple's; the length its next session gets,
 * `session_minutes`, does. koott-b that does not send it: by the package's type alone.
 */
export function nextOfPackage(row) {
  const couple = minutesSent(row) === COUPLE.minutes;
  return sessionLength({ ...row, session_type: couple ? COUPLE.type : undefined });
}

/**
 * The starts to offer for a length no type has, of the ones every koott-b knows: the couple's
 * from 80 minutes up, a consultation's up to 30, the hourly ones between. The next start is
 * 90, 40 and 60 minutes on, so a session of 61 to 79 minutes, or above 90, runs into it, and
 * a longer one than the starts were cut for can end after the working hours. A start here is
 * an offer, not a promise: koott-b checks for clashes when it is saved.
 */
const startsFor = (minutes, consultation) => {
  if (consultation && minutes <= 30) return 'psychiatry_30';
  return minutes >= COUPLE.minutes ? COUPLE.type : THERAPY.type;
};

/**
 * The same for the staff's forms, which may book a session at any start and at another
 * length (`chosen`): its own free times at its own length, else the ones nearest to the
 * length chosen, or typed before (startsFor).
 */
export function staffLength(session, chosen) {
  const own = ownOf(session);
  const minutes = Number(chosen) || sessionLength(session).minutes;
  return { minutes, type: minutes === own.minutes ? own.type : startsFor(minutes, own.type.startsWith('psychiatry_')) };
}

/** staffLength's free times, from a session's (or a booking form's) package type, session type and length. */
export const kindForPackageType = (packageType, sessionType, minutes) => (
  staffLength({ package_type: packageType || sessionType, session_type: sessionType, session_minutes: minutes }).type
);

/**
 * The free times for a session being edited, whose session type staff may just have changed:
 * a length koott-b sent belongs to the type it was sent with, not to another one picked.
 */
export function kindWhenEdited(session, sessionType) {
  const same = !sessionType || sessionType === session?.session_type;
  return kindForPackageType(session?.package?.package_type, sessionType || session?.session_type, same ? session?.session_minutes : undefined);
}

/**
 * The free times to use instead when koott-b's answer is not cut for the type asked for, or
 * null when it is. Before story 5.8 koott-b answers a child specialist's type with 50-minute
 * starts; only the answer's own `sessionMinutes` tells.
 */
export function typeInstead(type, answeredMinutes) {
  if (!clean(type).startsWith('cs_')) return null;
  const { minutes } = sessionLength({ package_type: type });
  return Number(answeredMinutes) === minutes ? null : startsFor(minutes, false);
}

/** 50 → "50 min", 80 → "1 hr 20 min", as the booking steps write a length. */
export const lengthLabel = (minutes) => (minutes < 60
  ? `${minutes} min`
  : [`${Math.floor(minutes / 60)} hr`, minutes % 60 ? `${minutes % 60} min` : ''].filter(Boolean).join(' '));
