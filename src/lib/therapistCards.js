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
import { qualificationsOf } from '@/lib/filters/qualifications';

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
    price: Number(p.price) || 0,
    // Real languages once the therapist has them; the old hardcoded pair is
    // kept only as the fallback for a row that predates migration 0020.
    languages: Array.isArray(p.languages) && p.languages.length
      ? p.languages
      : ['Malayalam', 'English'],
    experience: years > 0 ? `${years}+ years of experience` : '',
    priceFrom: p.price ? `Starting from INR${p.price}` : '',
    bio: introOf(p),
    modes: ['audio', 'video'],
    photo: p.cover_image_url || null,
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
    photo: p.cover_image_url || p.profile_picture_url || null,
    voice: p.voice_intro_url || null,
    years: Number(p.experience_years) || 0,
    price: Number(p.individual_session_price || p.price) || 0,
    languages: Array.isArray(p.languages) && p.languages.length ? p.languages : ['Malayalam', 'English'],
    tags: tags.map(titleCase),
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
