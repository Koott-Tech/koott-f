/**
 * Every top-level page app/[conditionSlug] serves: the 45 condition pages and the
 * pages ported from koott.in (the city pages and the standalone ones). All live
 * koott.in URLs, each kept at its own path.
 *
 * A plain list, with no imports, so the SEO parity capture (e2e/seo/capture-service-parity.mjs) and the journeys can read
 * it without loading the pages' copy. A Jest test holds it equal to
 * CONDITION_SLUGS plus the keys of KOOTT_STATIC_PAGES, so it cannot drift.
 */
export const CONDITION_PAGE_SLUGS = [
  'anxiety-treatment',
  'depression-treatment',
  'counselling-for-trauma',
  'panic-attack-treatment',
  'burnout-recovery',
  'grief-counselling',
  'addiction-treatment',
  'sleep-disorder-treatment',
  'ocd-treatment',
  'adhd-treatment',
  'abuse-counselling',
  'personality-disorder-management',
  'ptsd-treatment',
  'mood-disorder-treatment',
  'schizophrenia-treatment',
  'autistic-spectrum-treatment',
  'boost-productivity-counselling',
  'eating-disorder-treatment',
  'career-coaching-in-kerala',
  'counselling-for-suicidal-tendencies',
  'crisis-intervention-counselling',
  'counselling-for-existential-crisis',
  'chronic-illness-counseling',
  'behavioral-health-therapist',
  'emotional-self-regulation',
  'phobias-counselling',
  'improve-communication-skills',
  'pre-marital-counselling',
  'marital-counseling',
  'online-couples-therapy',
  'divorce-counselling',
  'family-counselling',
  'improve-communication-in-relationship',
  'postpartum-depression-treatment',
  'parental-counselling',
  'infertility-counselling',
  'female-sexual-concerns',
  'male-sexual-concerns',
  'intimacy-counselling',
  'newlywed-counseling',
  'sexual-trauma',
  'emotional-connection',
  'vaginismus',
  'lgbtq-counselling',
  'sexual-intimacy-issues',
];

export const STATIC_PAGE_SLUGS = [
  'selfhelp',
  'business',
  'psychotherapy',
  'partnership-clinic',
  'psychology-internships',
  'sex-education',
  'general-issues',
  'student-counselling-discount',
  'womens-mental-health',
  'brampton',
  'malayalam-online-counselling-in-dubai',
  'malayali-psychologist-in-canada',
  'malayali-psychologist-abudhabi',
  'malayali-psychologist-sharjah',
  'best-online-psychologist-in-kozhikode',
  'malayali-therapists',
  'malayali-psychologist-in-uk',
  'online-counseling-in-kerala',
  'online-malayali-psychologist-bangalore',
  'best-psychologist-in-kochi',
  'test',
  'malayali-psychologist-in-chennai',
  'malayali-psychologist-in-us',
  'best-psychologist-in-thiruvananthapuram',
  'malayali-psychologist-in-toronto',
  'psychiatry',
];

export const SERVICE_PAGE_SLUGS = [...CONDITION_PAGE_SLUGS, ...STATIC_PAGE_SLUGS];

export default SERVICE_PAGE_SLUGS;
