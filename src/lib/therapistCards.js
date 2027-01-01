/**
 * The two ways a public therapist record (GET /public/psychologists) becomes a
 * card, kept in one place so no page maps a therapist differently (story 4.1,
 * requirement 2; CM-04).
 *
 *   toCard(p)      the old card's shape (components/TherapistCard, `cardFields`);
 *                  the condition pages moved to the shared card in story 7.1
 *   toListCard(p)  the shared TherapistCard's shape (composites/TherapistCard),
 *                  drawn by Home and the therapist listing, plus what their
 *                  filters and search read (rawTags, expertise, methods, modes,
 *                  specialist, childTeen, qualifications)
 */

import { introOf } from '@/components/TherapistCard';
import { profileSlug, therapistSlug } from '@/lib/therapistSlug';
import { isChildTeen } from '@/lib/filters/childTeen';
import { isBookable } from '@/lib/notBookable';
import { qualificationsOf } from '@/lib/filters/qualifications';
import { therapistPhoto } from '@/lib/therapistPhoto';

/**
 * Map an API psychologist onto the old card's shape (moved here from
 * BookMalayaliPsychologists.jsx, unchanged).
 */
export function toCard(p) {
  const years = Number(p.experience_years) || 0;
  return {
    id: p.id,
    // Same slug the profile page matches on, so the two cannot drift.
    slug: therapistSlug(p),
    // Its /service-page URL: the stored (live koott.in) slug where it has one.
    pageSlug: profileSlug(p),
    name: p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
    role: p.designation || '',
    // Numbers, not sentences: the card sets its own tiles ("7 yrs", "₹1,499").
    years,
    bookable: isBookable(p),
    price: (isBookable(p) && Number(p.price)) || 0,
    // Real languages once the therapist has them; the old hardcoded pair is
    // kept only as the fallback for a row that predates migration 0020.
    languages: Array.isArray(p.languages) && p.languages.length
      ? p.languages
      : ['Malayalam', 'English'],
    experience: years > 0 ? `${years}+ years of experience` : '',
    priceFrom: isBookable(p) && p.price ? `Starting from INR${p.price}` : '',
    bio: introOf(p),
    modes: ['audio', 'video'],
    photo: therapistPhoto(p) || null,
    specialist: p.specialist_category || null,
    concerns: Array.isArray(p.area_of_expertise) ? p.area_of_expertise : [],
  };
}

/** Slugs ("bipolar-disorder") become "Bipolar Disorder"; labels already written out
    ("Anxiety and stress", from the imported profiles) are kept as they are. */
export const titleCase = (v) => (/[A-Z ]/.test(String(v || '')) ? String(v) : String(v || '')
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, (c) => c.toUpperCase())
  .replace(/\bAdhd\b/i, 'ADHD')
  .replace(/\bOcd\b/i, 'OCD'));

const list = (v) => (Array.isArray(v) ? v : []);

/** Map an API psychologist onto the shared TherapistCard's shape (Home's mapping, story 3.15). */
export function toListCard(p) {
  const tags = list(p.area_of_expertise);
  return {
    id: p.id,
    slug: therapistSlug(p),
    pageSlug: profileSlug(p), // its /service-page URL (the live slug where it has one)
    name: p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
    role: p.designation || p.specialist_category || '',
    // The profile's band while it opens (lib/profileOpening); null: this answer does not say.
    reg: p.registration_number === undefined ? null : String(p.registration_number || '').trim(),
    photo: therapistPhoto(p) || null,
    voice: p.voice_intro_url || null,
    years: Number(p.experience_years) || 0,
    // Shown but switched off (koott-b `bookable: false`): no price, time or booking (story 2.4).
    bookable: isBookable(p),
    price: (isBookable(p) && Number(p.individual_session_price || p.price)) || 0,
    languages: Array.isArray(p.languages) && p.languages.length ? p.languages : ['Malayalam', 'English'],
    tags: tags.map(titleCase),
    // D11.5: the Concerns-list values (most central first, koott-b 0056) the card's
    // marquee shows by their Concerns labels (withConcernTags), and the 1–3 tags
    // that turn under the name.
    concerns: list(p.concerns).map(String),
    cardTags: list(p.card_tags).map((x) => String(x).trim()).filter(Boolean).slice(0, 3),
    rawTags: tags.map((x) => String(x).toLowerCase()),
    expertise: list(p.expertise).map(String),
    // What the listing's extra panes read (story 4.1).
    methods: list(p.therapy_methods).map(String),
    modes: list(p.session_modes).length ? list(p.session_modes).map(String) : ['online'],
    specialist: p.specialist_category || null,
    childTeen: isChildTeen(p),
    // The Expertise pane's Role and Degree (D5.1, F2): { roles, degrees }.
    qualifications: qualificationsOf(p),
  };
}

/** "3+ yrs, Malayalam and 1 more": a card's line in the list to choose from (composites/TherapistPickList). */
export function pickLine(card) {
  const langs = list(card?.languages);
  const more = langs.length - 1;
  const spoken = langs.length ? `${langs[0]}${more > 0 ? ` and ${more} more` : ''}` : '';
  return [card?.years > 0 ? `${card.years}+ yrs` : '', spoken].filter(Boolean).join(', ');
}

/**
 * A card's marquee words (D11.5): its `concerns` written as the Concerns filter
 * writes them (`options`: the Concerns pane's { value, label }), in the
 * therapist's own order, so the cards differ; a value the list lacks is
 * title-cased. No concerns: the old `tags` (area_of_expertise) stay.
 */
export function concernTags(card, options = []) {
  const concerns = list(card?.concerns);
  if (!concerns.length) return list(card?.tags);
  const labels = new Map(list(options).map((o) => [String(o.value).toLowerCase(), o.label]));
  const seen = new Set();
  return concerns
    .map((v) => labels.get(String(v).toLowerCase()) || titleCase(v))
    .filter((l) => l && !seen.has(l) && seen.add(l));
}

/** The cards with their marquee words from the Concerns pane (`panes` from buildFilterPanes). */
export function withConcernTags(cards, panes) {
  const options = list(list(panes).find((p) => p.id === 'expertise')?.options);
  return list(cards).map((c) => (list(c.concerns).length ? { ...c, tags: concernTags(c, options) } : c));
}

/**
 * The old profile link by id (story 4.2): one 308 to the profile, worked out on the
 * server (app/therapist-profile/route.js). Only for a card with no slug of any kind.
 */
export const legacyProfileHref = (id) => `/therapist-profile?doctor=${encodeURIComponent(id)}`;

/**
 * A card's links (story 4.2, requirement 2): the profile at its /service-page slug
 * (stored first, worked out on the server with the card), booking by the name's slug;
 * the old link by id only when the card has neither, which now lands in one hop.
 */
export const bookHref = (c) => (c.slug ? `/book/${c.slug}` : legacyProfileHref(c.id));
export const profileHref = (c) => (c.pageSlug || c.slug ? `/service-page/${c.pageSlug || c.slug}` : legacyProfileHref(c.id));
