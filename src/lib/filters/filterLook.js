/**
 * How the filters draw their options (31 Dec design, Figma section D 11077:16415):
 * the short everyday names, the lines under them, the icons and the order. Only the
 * look: an option's `value` and `label` stay the vocabulary's own, so the URL, the
 * search and the analytics read as before.
 *
 * Icons are exported once from Figma ("Koott icon / X") to public/design/koott.
 */

const icon = (name) => `/design/koott/icon-${name}.svg`;

/** Drawn for an option Figma has no icon for: the Koott clover ("All therapists"). */
export const FALLBACK_ICON = icon('all-therapists');
export const COST_ICON = icon('cost');
export const NO_RESULTS_ICON = icon('no-results');

/** "All", the type pill's first choice (no `type` in the selection). */
export const ALL_TYPES = { short: 'All', sub: 'Therapists', icon: FALLBACK_ICON };

/** Therapist types by role page (data/experts EXPERT_ROLES slug), in Figma's order (D1, D8). */
export const TYPE_LOOK = [
  { value: 'consultant-psychologist', short: 'Consultant', sub: 'Psychologist', icon: icon('consultant') },
  { value: 'clinical-psychologist', short: 'Clinical', sub: 'Psychologist', icon: icon('clinical') },
  { value: 'psychiatrists', short: 'Psychiatrist', sub: 'Medical doctor', icon: icon('psychiatry') },
  { value: 'couple-therapist', short: 'Couple', sub: 'Therapist', icon: icon('couple') },
  { value: 'sex-and-intimacy-specialist', short: 'Sex and intimacy', sub: 'Specialist', icon: icon('sexual-health') },
  { value: 'child-psychologists', short: 'Child', sub: 'Psychologist', icon: icon('child-and-teen') },
  { value: 'parenting-specialists', short: 'Parenting', sub: 'Specialist', icon: icon('parenting') },
  { value: 'geriatric-specialist', short: 'Geriatric', sub: 'Specialist', icon: icon('elderly-care') },
];

/** Conditions, "what a doctor might call it" (D9): koott-b's `condition` values. */
export const CONDITION_LOOK = [
  { value: 'anxiety', short: 'Anxiety', icon: icon('anxiety') },
  { value: 'depression', short: 'Depression', icon: icon('low-mood') },
  { value: 'ocd', short: 'OCD', icon: icon('ocd') },
  { value: 'adhd', short: 'ADHD', icon: icon('focus') },
  { value: 'panic-attacks', short: 'Panic attacks', icon: icon('panic') },
  { value: 'trauma', short: 'Trauma', icon: icon('trauma') },
  { value: 'bipolar', short: 'Mood disorders', icon: icon('mood-changes') },
  { value: 'eating', short: 'Eating disorders', icon: icon('eating') },
  { value: 'addiction', short: 'Addiction', icon: icon('addiction') },
  { value: 'sleep', short: 'Sleep problems', icon: icon('sleep') },
  { value: 'sexual-dysfunction', icon: icon('sexual-health') },
  { value: 'geriatric', icon: icon('elderly-care') },
];

/**
 * `condition` values everyday life has its own word for (the Expertise tab), or that
 * are not a condition to pick: left out of Conditions, still read from an old link
 * (they become the matching Expertise, listingState urlSelection).
 */
export const NOT_CONDITIONS = new Set([
  'stress', 'burnout', 'self-esteem', 'anger', 'grief', 'loneliness', 'life-transitions', 'relationships', 'couples',
  'separation', 'family-conflict', 'parenting', 'child-behaviour', 'exam-stress', 'bullying', 'screen-time',
  'motivation', 'negative-thinking', 'overthinking', 'wellbeing', 'communication', 'emotional-regulation',
  'medication-review', 'psychiatric-assessment', 'suicide-self-harm', 'crisis', 'lgbtqia', 'womens-health',
]);

/** Expertise, "what everyday life calls it" (D10): koott-b's `expertise` values. */
export const EXPERTISE_LOOK = [
  { value: 'relationship-skills', short: 'Relationships', icon: icon('couple') },
  { value: 'stress-management', short: 'Stress', icon: icon('stress') },
  { value: 'anger-management', short: 'Anger', icon: icon('anger') },
  { value: 'grief-and-loss', short: 'Grief and loss', icon: icon('grief') },
  { value: 'loneliness', short: 'Loneliness', icon: icon('loneliness') },
  { value: 'work-related-concerns', short: 'Burnout', icon: icon('burnout') },
  { value: 'parenting-concerns', short: 'Parenting', icon: icon('parenting') },
  { value: 'self-improvement', short: 'Self-confidence', icon: icon('self-confidence') },
  { value: 'life-transitions', short: 'Life changes', icon: icon('life-changes') },
  { value: 'sleep-disorders', short: 'Sleep', icon: icon('sleep') },
  { value: 'child-teen', icon: icon('child-and-teen') },
];
/** Expertise values that stay in the Expertise tab though Conditions has the same one. */
export const EVERYDAY = new Set([...EXPERTISE_LOOK.map((o) => o.value), 'suicide-self-harm']);
/** The Expertise menu's nine tiles, in order (D3); one nobody offers makes room for the next expertise. */
export const EXPERTISE_MENU = [
  'relationship-skills', 'stress-management', 'anger-management', 'grief-and-loss', 'loneliness',
  'work-related-concerns', 'parenting-concerns', 'self-improvement', 'sleep-disorders',
];
export const EXPERTISE_MENU_MAX = 9;

/** Approaches in plain words, no icons (D11): koott-b's `method` values. */
export const APPROACH_LOOK = [
  { value: 'cbt', short: 'CBT', sub: 'Change unhelpful thoughts' },
  { value: 'act', short: 'ACT', sub: 'Make room for hard feelings' },
  { value: 'mindfulness', short: 'Mindfulness', sub: 'Stay with the present' },
  { value: 'dbt', short: 'DBT', sub: 'Steady strong emotions' },
  { value: 'emdr', short: 'EMDR', sub: 'Work through trauma' },
  { value: 'psychodynamic', short: 'Psychodynamic', sub: 'How the past shapes today' },
  { value: 'family-systems', short: 'Family therapy', sub: 'Heal patterns at home' },
];

/** Each language in its own letters (D4, D12); `tone` names its colour (FilterParts.module.css). */
export const LANGUAGE_LOOK = [
  { value: 'Malayalam', letter: 'അ', native: 'മലയാളം', lang: 'ml', tone: 'teal' },
  { value: 'English', letter: 'A', lang: 'en', tone: 'blue' },
  { value: 'Hindi', letter: 'अ', native: 'हिन्दी', lang: 'hi', tone: 'amber' },
  { value: 'Tamil', letter: 'அ', native: 'தமிழ்', lang: 'ta', tone: 'rose' },
  { value: 'Kannada', letter: 'ಅ', native: 'ಕನ್ನಡ', lang: 'kn', tone: 'violet' },
  { value: 'Telugu', letter: 'అ', native: 'తెలుగు', lang: 'te', tone: 'green' },
];

/** How you meet (D13): koott's two session modes. Audio call and chat are not offered as modes. */
export const MODE_LOOK = [
  { value: 'online', short: 'Video call', icon: icon('online') },
  { value: 'in_person', short: 'In person', icon: icon('location') },
];

/** What an option is called in the filters: Figma's short name, else the vocabulary's. */
export const optionName = (o) => String(o?.short || o?.label || '');

/** An option with no look of its own takes the icon Figma drew for the same thing in another tab. */
const ICON_BY_WORD = [
  [/\bocd\b|obsessive/i, 'ocd'], [/trauma|ptsd/i, 'trauma'], [/bipolar|mood disorder/i, 'mood-changes'],
  [/adhd|attention/i, 'focus'], [/panic/i, 'panic'], [/eating/i, 'eating'], [/addict|substance/i, 'addiction'],
  [/sexual/i, 'sexual-health'], [/anxi/i, 'anxiety'], [/depress/i, 'low-mood'], [/sleep|insomnia/i, 'sleep'],
  [/geriatric|elder/i, 'elderly-care'], [/couple|marriage|marital/i, 'couple'],
];
const iconByWord = (o) => {
  const found = ICON_BY_WORD.find(([words]) => words.test(`${o.label || ''} ${o.value || ''}`));
  return found ? icon(found[1]) : null;
};

const key = (v) => String(v ?? '').trim().toLowerCase();

/**
 * Options with their look: those `look` names first, in its order, then the rest as
 * they came. `fallbackIcon` is for those nothing is drawn for.
 */
export function dress(options, look = [], { fallbackIcon = null } = {}) {
  const at = new Map(look.map((l, i) => [key(l.value), i]));
  const rank = (o) => at.get(key(o.value)) ?? look.length;
  return (options || [])
    .map((o, i) => ({ o, i }))
    .sort((a, b) => rank(a.o) - rank(b.o) || a.i - b.i)
    .map(({ o }) => {
      const { value, ...own } = look[at.get(key(o.value))] || {};
      const withIcon = own.icon || !fallbackIcon ? own : { ...own, icon: iconByWord(o) || fallbackIcon };
      return { ...o, ...withIcon };
    });
}
