import { THERAPIST_SEO } from '@/data/therapistSeo';

/** "Irene Mariam" -> "irene-mariam" — the name's slug; /book/<slug> matches on it. */
export const therapistSlug = (t) => `${t.first_name || ''}-${t.last_name || ''}`
  .toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-|-$/g, '');

/**
 * The /service-page/<slug> a therapist's profile lives at: the record's own
 * `slug` (koott-b psychologists.slug, the live koott.in URL), else the name's.
 */
export const profileSlug = (t) => (t?.slug ? String(t.slug).toLowerCase() : therapistSlug(t || {}));

/** "Swathi  TO" and "swathi to" → "swathito": the same name, any case or spacing. */
const keyOf = (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** The record's own name (`name`, else first + last). */
const nameOf = (t) => t?.name || `${t?.first_name || ''} ${t?.last_name || ''}`;

/**
 * The therapist a /service-page/<slug> URL opens, out of the public list, or null:
 *   1. the record whose stored `slug` is this one (koott-b migration 0041);
 *   2. a record with no stored slug whose name's slug is this one (people
 *      with no live page, and every record where 0041 has not run). A record
 *      that has a slug answers only to it, so a person has one profile URL;
 *   3. TEMPORARY — the person data/therapistSeo.js names for this live URL,
 *      by exact name. Only for backends without 0041 (demo, production on
 *      2026-12-09), whose list has no `slug`. Delete this step (and the `known`
 *      option) once _bmad-output/pending-migrations.md shows 0041 and its slug
 *      loader applied on demo and production.
 * Nothing else: a slug that matches none of these is a real 404.
 * Used through lib/therapistLookup by the server page and the browser alike.
 * `known` is the slug → { name } map; tests pass their own.
 */
export function findBySlug(list, slug, { known = THERAPIST_SEO } = {}) {
  const rows = Array.isArray(list) ? list : [];
  const want = String(slug || '').toLowerCase();
  if (!want) return null;

  const stored = rows.find((t) => t?.slug && String(t.slug).toLowerCase() === want);
  if (stored) return stored;
  const named = rows.find((t) => !t?.slug && therapistSlug(t) === want);
  if (named) return named;

  const person = keyOf(known?.[want]?.name);
  return (person && rows.find((t) => keyOf(nameOf(t)) === person)) || null;
}

/**
 * Where an old name-slug link moves to: the stored `slug` of the list record
 * whose name's slug is `slug` and whose stored slug is a different one
 * ("irene-cherian" -> "irene-mariam"), else null. Only asked once findBySlug
 * found no one, so a record without a stored slug never gets here (step 2
 * answers it). /service-page/<slug> answers this with one 308.
 */
export function redirectSlug(list, slug) {
  const rows = Array.isArray(list) ? list : [];
  const want = String(slug || '').toLowerCase();
  if (!want) return null;
  const row = rows.find((t) => t?.slug && therapistSlug(t) === want && String(t.slug).toLowerCase() !== want);
  return row ? String(row.slug).toLowerCase() : null;
}
