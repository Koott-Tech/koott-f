import { THERAPIST_SEO } from '@/data/therapistSeo';

/** "Irene Mariam" -> "irene-mariam" — the name's slug; /book/<slug> matches on it. */
export const therapistSlug = (t) => `${t.first_name || ''}-${t.last_name || ''}`
  .toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/**
 * Whom /book/<slug> books: the name's slug, as ever, else the stored address (a package
 * names its therapist by it, lib/planPurchases). Null when no one has it.
 */
export function findForBooking(list, slug) {
  const want = String(slug || '').toLowerCase();
  return list.find((t) => therapistSlug(t) === want)
    || list.find((t) => t?.slug && String(t.slug).toLowerCase() === want) || null;
}

/** The /book/<slug> that opens this one of `list`: the name's slug, or the stored one where two share a name. */
export function bookingSlug(list, t) {
  const byName = therapistSlug(t);
  return findForBooking(list, byName)?.id === t.id || !t.slug ? byName : String(t.slug).toLowerCase();
}

/** "Swathi  TO" and "swathi to" → "swathito": the same name, any case or spacing. */
const keyOf = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The record's own name (`name`, else first + last). */
const nameOf = (t) => t?.name || `${t?.first_name || ''} ${t?.last_name || ''}`;

/**
 * TEMPORARY, with data/therapistSeo.js: person (name key) → live koott.in slug,
 * the map read the other way round, so a record with no stored `slug` (a
 * backend without koott-b migration 0041: production on 2026-12-09) still
 * links to, is listed in the sitemap at, and is opened only at its live URL
 * ("Irene Cherian" → irene-mariam, not irene-cherian). Delete with the map, once
 * _bmad-output/pending-migrations.md shows 0041 and its slug loader applied on
 * demo and production.
 */
export function liveSlugsByName(known = THERAPIST_SEO) {
  const out = new Map();
  for (const [slug, v] of Object.entries(known || {})) {
    const k = keyOf(v?.name);
    if (k && !out.has(k)) out.set(k, slug);
  }
  return out;
}
const LIVE_BY_NAME = liveSlugsByName();

/** The URL slug of a record, given the person → live slug map. */
const slugOf = (t, liveByName) => {
  if (t?.slug) return String(t.slug).toLowerCase();
  return liveByName.get(keyOf(nameOf(t))) || therapistSlug(t || {});
};

/**
 * The /service-page/<slug> a therapist's profile lives at, in this order:
 *   1. the record's own `slug` (koott-b psychologists.slug, the live koott.in URL);
 *   2. TEMPORARY: the live slug data/therapistSeo.js names for this person
 *      (backends without 0041; see LIVE_BY_NAME);
 *   3. the name's slug.
 * One argument only: it is used as `.map(profileSlug)`.
 */
export const profileSlug = (t) => slugOf(t, LIVE_BY_NAME);

/**
 * The therapist a /service-page/<slug> URL opens, out of the public list, or
 * null: the record whose profileSlug is this one, i.e.
 *   1. the record whose stored `slug` is this one (koott-b migration 0041);
 *   2. TEMPORARY, a record with no stored slug whose person data/therapistSeo.js
 *      names for this live URL (by name, ignoring case and spacing). Only for
 *      backends without 0041 (production on 2026-12-09), whose list has no
 *      `slug`. Goes with the map, once pending-migrations.md shows 0041 and its
 *      loader applied on demo and production;
 *   3. a record with neither whose name's slug is this one (people with no
 *      live page).
 * A person answers to that one slug only, so they have one profile URL; their
 * other name slug moves there (redirectSlug). Nothing else: a slug that
 * matches none of these is a real 404.
 * Used through lib/therapistLookup by the server page.
 * `known` is the slug → { name } map; tests pass their own.
 */
export function findBySlug(list, slug, { known } = {}) {
  const rows = Array.isArray(list) ? list : [];
  const want = String(slug || '').toLowerCase();
  if (!want) return null;
  const liveByName = known ? liveSlugsByName(known) : LIVE_BY_NAME;
  const stored = rows.find((t) => t?.slug && String(t.slug).toLowerCase() === want);
  if (stored) return stored;
  return rows.find((t) => !t?.slug && slugOf(t, liveByName) === want) || null;
}

/**
 * The name slugs that were addresses before the live ones were stored, and where they moved. Written
 * down, so that they keep working when staff correct the spelling of a name.
 */
const MOVED = {
  'irene-cherian': 'irene-mariam',
  'liana-sameer': 'fathima-liana',
  'dr-gayathri-v': 'dr-gayathri-vijayalakshmi',
  'dr-sangeetha-o-s': 'dr-sangeetha-o-s-1',
  'shuhaima-hanna-katti': 'shuhaima-katti',
  'swathi-to': 'swathi-t-o',
};

/**
 * Pages koott.in once had of therapists who have none today, and that Google still knows (Search
 * Console, read 22 Dec 2026). Their address opens the list of therapists, but only while koott-b
 * has nobody there: whoever comes back has their page again.
 */
const LEFT = new Set([
  'ananya-p', 'anusmitha-praveen', 'aysha-muhammad', 'devika-kp', 'dr-albin-eldhose-1', 'dr-albin-eldhose-2', 'dr-muna',
  'dr-pranav-manikandan', 'lakshmi-k-1', 'niya-joseph', 'rajina-rs', 'sinu-mehana',
]);

/** Was this the page of a therapist who has left? Only asked once nobody was found there. */
export const hasLeft = (slug) => LEFT.has(String(slug || '').toLowerCase());

/**
 * Where an old name-slug link moves to: the profile slug (stored, else the
 * TEMPORARY live one) of the list record whose name's slug is `slug` and whose
 * profile slug is a different one ("irene-cherian" -> "irene-mariam"), else the
 * one in MOVED while somebody has that address, else null. Only asked once
 * findBySlug found no one. /service-page/<slug> answers this with one 308.
 */
export function redirectSlug(list, slug, { known } = {}) {
  const rows = Array.isArray(list) ? list : [];
  const want = String(slug || '').toLowerCase();
  if (!want) return null;
  const liveByName = known ? liveSlugsByName(known) : LIVE_BY_NAME;
  const row = rows.find((t) => therapistSlug(t) === want && slugOf(t, liveByName) !== want);
  if (row) return slugOf(row, liveByName);
  const to = Object.hasOwn(MOVED, want) ? MOVED[want] : null;
  return to && rows.some((t) => slugOf(t, liveByName) === to) ? to : null;
}
