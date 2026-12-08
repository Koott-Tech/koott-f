import { THERAPIST_SEO } from '@/data/therapistSeo';

/** "Irene Mariam" -> "irene-mariam" — the slug /service-page and /book match on. */
export const therapistSlug = (t) => `${t.first_name || ''}-${t.last_name || ''}`
  .toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/** "Dr. Swathi T O" and "swathi-to" → "swathito": no "dr", no spaces or marks. */
const keyOf = (v) => String(v || '').toLowerCase().replace(/^dr\b\.?[\s-]*/, '').replace(/[^a-z0-9]/g, '');

/** The record's own name (`name`, else first + last), whatever the slug says. */
const nameOf = (t) => t?.name || `${t?.first_name || ''} ${t?.last_name || ''}`;

/**
 * The therapist a /service-page/<slug> URL opens, out of the public list. The
 * Wix URLs koott.in published do not always equal the name's slug, so, in order:
 *   1. the name's slug ("meera-nair");
 *   2. the person that live URL is about (data/therapistSeo.js `name`):
 *      "fathima-liana" is Liana Sameer, "irene-mariam" Irene Cherian. Names are
 *      compared without "Dr", spaces or marks ("Swathi T O" = "Swathi TO"), or,
 *      when exactly one record fits, as a prefix ("Dr. Gayathri V" for
 *      "Dr. Gayathri Vijayalakshmi");
 *   3. the slug without Wix's "-1" duplicate suffix ("dr-sangeetha-o-s-1");
 *   4. the slug without a leading "dr" on either side ("aswathy-balan" is
 *      Dr. Aswathy Balan);
 *   5. the first name, only when exactly one record has it; two or more
 *      ("fathima-…", "aswathy-…") is not found rather than a guess.
 * `loose: false` keeps only step 1 (/book/<slug>). Used by the server page
 * (lib/therapistLookup) and the browser alike. `known` is the slug → { name }
 * map (THERAPIST_SEO); tests pass their own.
 */
export function findBySlug(list, slug, { loose = true, known = THERAPIST_SEO } = {}) {
  const rows = Array.isArray(list) ? list : [];
  const want = String(slug || '').toLowerCase();
  if (!want) return null;
  const exact = (s) => rows.find((t) => therapistSlug(t) === s) || null;
  const only = (pred) => { const hits = rows.filter(pred); return hits.length === 1 ? hits[0] : null; };
  if (!loose) return exact(want);

  const hit = exact(want);
  if (hit) return hit;

  const person = keyOf(known?.[want]?.name);
  if (person) {
    const same = rows.find((t) => keyOf(nameOf(t)) === person);
    if (same) return same;
    const prefix = only((t) => { const k = keyOf(nameOf(t)); return k && (k.startsWith(person) || person.startsWith(k)); });
    if (prefix) return prefix;
  }

  const unsuffixed = want.replace(/-\d+$/, '');
  if (unsuffixed !== want) {
    const u = exact(unsuffixed);
    if (u) return u;
  }

  const bare = (s) => s.replace(/^dr-/, '');
  const noDr = only((t) => bare(therapistSlug(t)) === bare(unsuffixed));
  if (noDr) return noDr;

  const first = bare(unsuffixed).split('-')[0];
  return (first && only((t) => bare(therapistSlug(t)).split('-')[0] === first)) || null;
}
