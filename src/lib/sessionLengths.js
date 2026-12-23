/**
 * How long a booked session is, and which free times to ask koott-b for when it is moved,
 * given to another therapist or followed by the next one of its package (story 5.8). Both
 * come from the package's stored `package_type`. Pure: the client's and the staff's pages
 * use the same table, which is koott-b's own (utils/sessionMeetDuration: the length of the
 * meeting, the calendar entry and the receipt).
 */

/* A child specialist's lengths, by what the package is and who the session is with. */
const CHILD_MINUTES = {
  init: { parent: 60, child: 90, family: 120 },
  fu: { parent: 60, child: 60, family: 90 },
};

const clean = (packageType) => String(packageType || '').trim().toLowerCase();

/** The length a package sells, or null when its type names none (`individual`, `package_3`: 50). */
export function packageMinutes(packageType) {
  const type = clean(packageType);
  const psychiatry = /^psychiatry_(15|30)(?:_package_\d+)?$/.exec(type);
  if (psychiatry) return Number(psychiatry[1]);
  if (type.startsWith('couple')) return 80;
  const child = /^cs_(?:(init)(?:_.+)?|(fu)_[^_]+)_(parent|child|family)$/.exec(type);
  return child ? CHILD_MINUTES[child[1] || child[2]][child[3]] : null;
}

/**
 * The `type` for the free times address: the starts cut for this session's own length.
 * A pack of couple sessions or consultations is asked for by its kind (`couple`,
 * `psychiatry_15`), which is what koott-b cuts for the pack too; one from before story 5.8
 * would answer the pack's own name with 50-minute starts, and refuse most of them.
 */
export function freeTimesType(packageType) {
  const type = clean(packageType);
  const psychiatry = /psychiatry_(15|30)/.exec(type);
  if (psychiatry) return `psychiatry_${psychiatry[1]}`;
  if (type.includes('couple')) return 'couple';
  return type.startsWith('cs_') && packageMinutes(type) ? type : 'individual';
}
