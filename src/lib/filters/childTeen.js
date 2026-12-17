/**
 * "Child & teen" under the listing's Expertise pane (story 4.1, requirement 8;
 * D4, F5). koott-b 3.13 has no field that names child and teen therapists, so
 * the listing works it out from what the public list already carries.
 */

/** The Expertise value "Child & teen" carries in a selection and in the URL. */
export const CHILD_TEEN = 'child-teen';
export const CHILD_TEEN_LABEL = 'Child & teen';

/** specialist_category values that are child and teen work. */
const CHILD_CATEGORIES = new Set(['child_specialist', 'better_parent']);

/** Children, teens, adolescents or parenting, as a word (hyphens and underscores read as spaces). */
const CHILD_WORDS = /\b(child|children|childhood|kids?|teens?|teenagers?|teenage|adolescen(t|ts|ce)|youth|parent|parents|parenting)\b/i;

const words = (v) => String(v || '').replace(/[-_]+/g, ' ');

/**
 * True when a public therapist record is child and teen work: its
 * `specialist_category` is child_specialist or better_parent, or its title
 * (designation) or any `area_of_expertise` value names children, teens,
 * adolescents or parenting.
 */
export function isChildTeen(p) {
  if (!p) return false;
  if (CHILD_CATEGORIES.has(String(p.specialist_category || ''))) return true;
  if (CHILD_WORDS.test(words(p.designation))) return true;
  const areas = Array.isArray(p.area_of_expertise) ? p.area_of_expertise : [];
  return areas.some((a) => CHILD_WORDS.test(words(a)));
}
