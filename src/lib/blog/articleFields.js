/**
 * A post's people and extras as the 12 Dec pages show them (story 6.2), from
 * koott-b's answers with and without story 6.4's fields (migration 0050):
 *
 *   GET /blogs/slug/:slug   author: Author|null, verified_by: Author|null,
 *                           is_editors_pick: boolean, key_points: string[],
 *                           category_refs: [{ slug, label, path }]
 *   Author                  { slug, name, title, bio, avatar_url, profile_path }
 *
 * Before 0050 (or 0042) the fields are missing: no reviewer, no key points, not
 * an editor's pick, and the author is the post's `author_name` alone. Nothing is
 * made up: a field the data does not carry is left out. Pure, so Jest can test it.
 */

/** The bio line Figma writes under an author with none of their own (10312:11614). */
export const DEFAULT_BIO = 'Writes for Koottaksharangal, the Koott blog.';

const text = (v) => (typeof v === 'string' ? v.trim() : '');

/** An Author record → { name, slug, title, bio, avatarUrl, href }, or null without a name. */
export function personOf(record) {
  const name = text(record?.name);
  if (!name) return null;
  const slug = text(record.slug) || null;
  const path = text(record.profile_path);
  return {
    name,
    slug,
    title: text(record.title) || null,
    bio: text(record.bio) || null,
    avatarUrl: text(record.avatar_url) || null,
    href: path.startsWith('/') && !path.startsWith('//') ? path : (slug ? `/members-area/${encodeURIComponent(slug)}/profile` : null),
  };
}

/** Who wrote the post: its author record, else its author_name alone, else null. */
export function authorOf(post) {
  const fromRecord = personOf(post?.author);
  if (fromRecord) return fromRecord;
  const name = text(post?.author_name);
  return name ? { name, slug: null, title: null, bio: null, avatarUrl: null, href: null } : null;
}

/** Who checked it (6.4's verified_by), or null: the chip and the card show only with one. */
export const reviewerOf = (post) => personOf(post?.verified_by);

/** 6.4's key points: up to 8 non-empty lines, or [] (the callout is hidden). */
export function keyPointsOf(post) {
  const raw = Array.isArray(post?.key_points) ? post.key_points : [];
  return raw.map(text).filter(Boolean).slice(0, 8);
}

/** 6.4's Editor's pick flag: only a real `true` counts. */
export const isEditorsPick = (card) => card?.is_editors_pick === true;

/** The post's first category as the breadcrumb shows it ({ label, href }), or null. */
export function primaryCategory(post) {
  const ref = (Array.isArray(post?.category_refs) ? post.category_refs : []).find((c) => text(c?.label));
  if (!ref) return null;
  const path = text(ref.path);
  return { slug: text(ref.slug) || null, label: text(ref.label), href: path.startsWith('/') && !path.startsWith('//') ? path : null };
}

/** The tag over a post row or card: its first category's name, or null. */
export function cardTag(card) {
  const first = (Array.isArray(card?.categories) ? card.categories : []).map(text).find(Boolean);
  return first || null;
}

/** The line under a name on the bio card: their bio, else their title, else Figma's line. */
export const bioLine = (person) => person?.bio || person?.title || DEFAULT_BIO;

/** A card's date: published, else created. */
export const cardDate = (card) => card?.published_at || card?.created_at || null;
