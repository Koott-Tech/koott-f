/**
 * The therapist search Home and the listing share (story 4.1, requirement 7;
 * Home's own matching since story 3.15, moved here unchanged).
 *
 * A query matches a card (lib/therapistCards toListCard) on its name, its role,
 * what it helps with (`rawTags`: "anxiety", "stress-burnout" read as "stress
 * burnout") or its Expertise (by the vocabulary's label when known, or by a
 * sub-concern under it: "family anxiety" finds who helps with Anxiety disorders).
 */

/** Expertise value → its lower-case label and sub-concerns, a line each, from a pane's options. */
export const labelsOf = (options) => new Map((options || []).map((o) => [String(o.value), [o.label, ...(o.keywords || [])].join('\n').toLowerCase()]));

/**
 * True when `query` (trimmed, any case) is empty or found in the card.
 * `expertiseLabel` is a Map from labelsOf(expertise options); optional.
 */
export function matchesSearch(card, query, expertiseLabel = new Map()) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  return String(card.name || '').toLowerCase().includes(q)
    || String(card.role || '').toLowerCase().includes(q)
    || (card.rawTags || []).some((x) => String(x).replace(/-/g, ' ').includes(q))
    || (card.expertise || []).some((x) => (expertiseLabel.get(x) || String(x).replace(/-/g, ' ')).includes(q));
}
