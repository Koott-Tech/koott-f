/**
 * The blog on the 12 Dec design (story 6.2; Figma hub 10312:11056, post
 * 10312:11462): the words the pages draw themselves (a post's own words come
 * from koott-b) and the topic tiles. Figma's lines unless marked; all of them
 * on the copy-review list.
 */

/** The hub, /blog. */
export const BLOG_COPY = {
  // live koott.in's h1 on /blog and every /blog/categories/<slug> page, word for word (SEO), visually hidden
  h1: 'കൂട്ടക്ഷരങ്ങൾ Mental Health Updates for Kerala',
  wordmark: 'കൂട്ടക്ഷരങ്ങൾ',
  kicker: 'Koottaksharangal is Koott Blogs',
  lead: 'Honest, easy reads on mental health, written by our psychologists for Malayalis everywhere.',
  searchLabel: 'Search articles',
  searchPlaceholder: 'Search articles',
  topicsTitle: 'Browse by topic',
  viewMore: 'View more',
  pickTitle: "Editor's pick",
  latestTitle: 'Latest articles',
  // No frame draws these (ours, copy review): the search's heading (visually hidden) and its empty line.
  resultsTitle: 'Search results',
  // `{q}` is what was typed. Plain strings only: the copy goes to the search island (a client component).
  noMatch: 'No articles match “{q}”. Try another word, or browse the topics below.',
  categoryEmpty: 'No posts in this category yet.',
  authorEmpty: 'No posts yet.',
};

/** A category's line when it has no description of its own (as today). */
export const categoryLead = (label) => `Everything we have written on ${label}.`;
/** An author's line when they have no bio (as today). */
export const authorLead = (name) => `Everything ${name} has written for Koott.`;

/** A post's own frame lines (10312:11462). */
export const POST_COPY = {
  blog: 'Blog',
  tocTitle: 'This article includes',
  keyPoints: 'Key points',
  writtenBy: 'Written by',
  verifiedBy: 'Verified by',
  ctaTitle: "Not sure which one you're feeling?",
  ctaText: 'A Malayali psychologist can help you make sense of it, often today.',
  ctaAction: 'Talk to a psychologist',
  ctaHref: '/book-malayali-psychologists',
  related: 'Keep reading',
  tags: 'Tags', // D8: koott.in's "Tags:" under a post
};

/**
 * Each topic's tile (Figma 10312:11095): koott-b 6.4's five topics in Figma's
 * order and shapes; a topic Figma does not draw takes the next tile in turn.
 */
const TILES = [
  { shape: 'ring', colour: 'lime' },
  { shape: 'half', colour: 'blue' },
  { shape: 'star', colour: 'violet' },
  { shape: 'circle', colour: 'pink' },
  { shape: 'pill', colour: 'amber' },
];
const TILE_OF = {
  'anxiety-and-stress': TILES[0],
  'depression-and-mood': TILES[1],
  ocd: TILES[2],
  relationships: TILES[3],
  'self-checks': TILES[4],
};

/** koott-b topics → TopicRow rows (look "tile"), each to /blog?topic=<slug>. */
export function topicRows(topics = []) {
  return (Array.isArray(topics) ? topics : [])
    .filter((t) => t?.slug && t?.label)
    .map((t, i) => ({ slug: t.slug, label: t.label, href: `/blog?topic=${encodeURIComponent(t.slug)}`, ...(TILE_OF[t.slug] || TILES[i % TILES.length]) }));
}

/** koott-b categories → plain TopicRow rows ("View more"), each to its category page. */
export function categoryRows(categories = []) {
  return (Array.isArray(categories) ? categories : [])
    .filter((c) => c?.slug && c?.label && (c.post_count == null || c.post_count > 0))
    .map((c) => ({ slug: c.slug, label: c.label, href: `/blog/categories/${encodeURIComponent(c.slug)}` }));
}
