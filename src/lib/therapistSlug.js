/** "Irene Mariam" -> "irene-mariam" — the slug /service-page and /book match on. */
export const therapistSlug = (t) => `${t.first_name || ''}-${t.last_name || ''}`
  .toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/**
 * The therapist a /service-page/<slug> URL opens, out of the public list. The
 * Wix URLs koott.in published do not always equal the name's slug, so, in order:
 *   1. the name's slug ("irene-mariam");
 *   2. the same without Wix's "-1" duplicate suffix ("renima-k-prema-1");
 *   3. the first record whose slug starts with the URL's first name (Wix slugs
 *      that carry a middle name or a surname the record does not), where a
 *      leading "dr" counts with the word after it, so "dr-sangeetha-…" does not
 *      open the first doctor in the list.
 * `loose: false` keeps only step 1 (/book/<slug>). Used by the server page
 * (lib/therapistLookup) and the browser alike.
 */
export function findBySlug(list, slug, { loose = true } = {}) {
  const rows = Array.isArray(list) ? list : [];
  const want = String(slug || '').toLowerCase();
  if (!want) return null;
  const exact = (s) => rows.find((t) => therapistSlug(t) === s) || null;
  if (!loose) return exact(want);
  const hit = exact(want) || exact(want.replace(/-\d+$/, ''));
  if (hit) return hit;
  const parts = want.split('-');
  const first = parts[0] === 'dr' && parts[1] ? `dr-${parts[1]}` : parts[0];
  return rows.find((t) => therapistSlug(t).startsWith(first)) || null;
}
