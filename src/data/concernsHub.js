/**
 * The Concerns hub at /counselling (story 7.2 requirement 1, 12 Dec Figma
 * "Concerns · v2" 10312:10463): its words, the "People often start here"
 * cards and the "Browse by topic" rows, each row with the one page it opens.
 *
 * Rows go to the condition page that covers them (`/anxiety-treatment`, W2),
 * never to /conditions/<slug>; a row no condition page covers goes to the
 * listing with its concern (`/book-malayali-psychologists?concern=<slug>`, Q29).
 * Where a row's slug is also a concern slug (data/concernDetails), it goes
 * where D6's map sends that concern (data/concernTargets); a Jest test holds
 * the two together.
 *
 * The closing "All conditions" group lists every condition page from the
 * header menu (Q28), so each keeps a link from the hub.
 *
 * Words are Figma's (X3), on the copy-review list.
 */

import { CONDITION_MENU } from '@/data/conditions/menu';
import { CONCERN_TARGETS, listingForConcern } from '@/data/concernTargets';
import { menuLabel } from '@/lib/servicePage/adapters';

/** Figma's lines (copy review before production). */
export const HUB_COPY = {
  title: "What's on your mind?",
  lead: "Understand what you're feeling, and find a Malayali therapist who knows how to help.",
  searchLabel: 'Search concerns',
  searchPlaceholder: 'Try anxiety, sleep or anger',
  featuredTitle: 'People often start here',
  browseTitle: 'Browse by topic',
  // No frame draws the empty result (07-marketing-pages §4): the line and its link are ours.
  noMatch: "Nothing matches that yet. Tell our care team what's going on and they'll point you to the right therapist.",
  noMatchAction: 'Chat on WhatsApp',
  nudgeTitle: 'Not sure who to choose?',
  nudgeText: 'Ask our care team on WhatsApp.',
  nudgeAction: 'Chat',
  selfCheckTitle: 'Not sure what to call it?',
  selfCheckText: "Two short checklists can help you put it into words. They're a starting point, not a diagnosis.",
  closingTitle: 'Rather talk it through?',
  closingText: "Message our care team on WhatsApp. They'll listen and point you to the right therapist, for free.",
  closingAction: 'Chat on WhatsApp',
  /** The page's h1, visually hidden: today's text, kept for search engines (SEO review session). */
  h1: 'All conditions',
  allConditionsTitle: 'All conditions',
};

/** The self-check card (Q24: to /assessments) and the link under it. */
export const SELF_CHECKS = [
  { title: 'Self Assessment Test', meta: '10 questions, 3 minutes', href: '/assessments' },
];
/** Q24 asks for "the stress condition page"; none exists, so the nearest one (held). */
export const SELF_CHECK_LINK = { label: 'What is stress?', href: '/burnout-recovery' };

/** "People often start here" (10312:10499): Figma's three cards, each to its condition page. */
export const HUB_FEATURED = [
  {
    slug: 'anxiety',
    title: 'Anxiety and stress',
    body: "Worry that won't switch off, racing thoughts, a tight chest.",
    image: '/design/concerns/breathe.webp',
    tone: 'lime',
    href: '/anxiety-treatment',
  },
  {
    slug: 'depression',
    title: 'Low mood and depression',
    body: 'Feeling flat, tired or empty for weeks at a time.',
    image: '/design/concerns/monsoon-window.webp',
    tone: 'blue',
    href: '/depression-treatment',
  },
  {
    slug: 'relationships',
    title: 'Couples and marriage',
    body: 'Arguments, distance, or trust that needs rebuilding.',
    image: '/design/concerns/couple-sofa.webp',
    tone: 'pink',
    href: '/online-couples-therapy',
  },
];

const row = (slug, label, shape, colour, href) => ({ slug, label, shape, colour, href });

/** "Browse by topic" (10312:10519): the groups and rows as Figma draws them, with each shape's colour. */
export const HUB_GROUPS = [
  {
    key: 'feelings',
    title: 'Feelings',
    rows: [
      row('anxiety', 'Anxiety and stress', 'ring', 'lime', '/anxiety-treatment'),
      row('depression', 'Low mood and depression', 'half', 'blue', '/depression-treatment'),
      row('anger', 'Anger', 'star', 'orange', '/emotional-self-regulation'),
      row('loneliness', 'Loneliness', 'circle', 'violet', listingForConcern('loneliness')),
    ],
  },
  {
    key: 'relationships',
    title: 'Relationships',
    rows: [
      row('relationships', 'Couples and marriage', 'circle', 'pink', '/online-couples-therapy'),
      row('family', 'Family conflict', 'half', 'amber', '/family-counselling'),
      row('breakups', 'Breakups and heartbreak', 'ring', 'pinklight', listingForConcern('breakups')),
    ],
  },
  {
    key: 'life-events',
    title: 'Life events',
    rows: [
      row('grief', 'Grief and loss', 'half', 'purple', '/grief-counselling'),
      row('trauma', 'Trauma', 'ring', 'blue', '/counselling-for-trauma'),
      row('stress-burnout', 'Burnout and work stress', 'pill', 'amber', '/burnout-recovery'),
    ],
  },
  {
    key: 'conditions',
    title: 'Conditions',
    rows: [
      row('ocd', 'OCD', 'star', 'lime', '/ocd-treatment'),
      row('adhd', 'ADHD', 'pill', 'blue', '/adhd-treatment'),
      row('panic-attacks', 'Panic attacks', 'ring', 'orange', '/panic-attack-treatment'),
      row('mood-disorders', 'Mood disorders', 'half', 'violet', '/mood-disorder-treatment'),
      row('eating', 'Eating disorders', 'circle', 'pinklight', '/eating-disorder-treatment'),
    ],
  },
  {
    key: 'children',
    title: 'Children and teens',
    rows: [
      row('behaviour-in-children', 'Behaviour in children', 'star', 'amber', '/parental-counselling'),
      row('child-adolescent', 'Teen support, ages 13 to 17', 'circle', 'lime', listingForConcern('child-adolescent')),
    ],
  },
];

/** Figma's shape sequence down the topic rows, reused in turn for the "All conditions" rows (Figma draws none there). */
const SHAPE_CYCLE = HUB_GROUPS.flatMap((g) => g.rows.map(({ shape, colour }) => ({ shape, colour })));

/** Q28: every condition page in the header menu's order, as one closing group. */
export function allConditionsGroup(menu = CONDITION_MENU) {
  const items = menu.flatMap((cat) => [...(cat.items || []), ...(cat.groups || []).flatMap((g) => g.items || [])]);
  return {
    key: 'all-conditions',
    title: HUB_COPY.allConditionsTitle,
    rows: items.map((it, i) => row(it.slug, menuLabel(it.label), SHAPE_CYCLE[i % SHAPE_CYCLE.length].shape,
      SHAPE_CYCLE[i % SHAPE_CYCLE.length].colour, `/${it.slug}`)),
  };
}

/** Every group the hub draws, Figma's five and then "All conditions". */
export function hubGroups() {
  return [...HUB_GROUPS, allConditionsGroup()];
}

/** Row slug → target for the rows that share a slug with a concern (the D6 map's agreement). */
export function sharedConcernRows(groups = HUB_GROUPS) {
  return groups.flatMap((g) => g.rows).filter((r) => r.slug in CONCERN_TARGETS);
}

/** Rows whose label holds the query (case and spacing ignored); '' keeps every row. */
export function filterGroups(groups, query) {
  const q = String(query || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return groups;
  return groups
    .map((g) => ({ ...g, rows: g.rows.filter((r) => r.label.toLowerCase().includes(q)) }))
    .filter((g) => g.rows.length);
}
