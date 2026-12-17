/**
 * D6, prepared (story 7.2 requirement 5): where each of the 33 concern pages
 * (/conditions/<slug>, data/concernDetails) would send a visitor once the
 * concern pages fold into the condition pages: the condition page that covers
 * the concern, or, where none does, the therapist listing with the concern
 * (`/book-malayali-psychologists?concern=<slug>`, Q29).
 *
 * NOT switched on. /conditions/<slug> keeps serving its page, and the profile's
 * ConcernSheet keeps reading concernDetails, until the user answers D6 (held).
 * The redirect patch that reads this map waits in
 * side-session-notes/runner/e7-held/7.2/.
 *
 * Plain data with no imports, so a route or next.config can read it as is.
 * The Concerns hub (data/concernsHub) sends its rows to the same targets
 * wherever a row and a concern share a slug (a Jest test holds the two together).
 */

/** The listing's path (lib/filters/listingUrl LISTING_PATH; a test keeps them equal). */
export const LISTING = '/book-malayali-psychologists';

/** The listing with a concern: /book-malayali-psychologists?concern=<slug>. */
export const listingForConcern = (slug) => `${LISTING}?concern=${encodeURIComponent(String(slug))}`;

/**
 * Concern slug → its condition page (`/<slug>` in CONDITION_SLUGS), or null
 * when no condition page covers it (then the listing with the concern).
 */
export const CONCERN_CONDITION = {
  anxiety: 'anxiety-treatment',
  depression: 'depression-treatment',
  'stress-burnout': 'burnout-recovery',
  overthinking: null,
  ocd: 'ocd-treatment',
  adhd: 'adhd-treatment',
  autism: 'autistic-spectrum-treatment',
  'learning-academic': null,
  'child-adolescent': null,
  parenting: 'parental-counselling',
  relationships: 'online-couples-therapy',
  family: 'family-counselling',
  'sexual-health': 'sexual-intimacy-issues',
  grief: 'grief-counselling',
  trauma: 'counselling-for-trauma',
  addiction: 'addiction-treatment',
  anger: 'emotional-self-regulation',
  'self-esteem': null,
  sleep: 'sleep-disorder-treatment',
  bipolar: 'mood-disorder-treatment',
  psychosis: 'schizophrenia-treatment',
  personality: 'personality-disorder-management',
  eating: 'eating-disorder-treatment',
  'life-transitions': null,
  loneliness: null,
  career: 'career-coaching-in-kerala',
  perinatal: 'postpartum-depression-treatment',
  crisis: 'crisis-intervention-counselling',
  somatic: null,
  cognitive: null,
  assessments: null,
  'personal-growth': null,
  'talking-therapy': null,
};

/** Concern slug → the one place it goes: `/<condition>` or the listing with the concern. */
export const CONCERN_TARGETS = Object.fromEntries(
  Object.entries(CONCERN_CONDITION).map(([slug, page]) => [slug, page ? `/${page}` : listingForConcern(slug)]),
);

/** The target of a concern slug, or null for a slug that is not a concern. */
export function concernTarget(slug) {
  return CONCERN_TARGETS[String(slug || '').trim().toLowerCase()] || null;
}
