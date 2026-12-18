/**
 * koott.in's blog tags (decision U2, story D6.2): which posts carry a tag. Pure,
 * so Jest can test it.
 *
 * koott-b keeps a post's tags as labels (blogs.tags); data/blogTags.js holds each
 * live tag's slug, its exact label and the posts the live tag lists. A post
 * carries a tag when its tags hold the exact label (Wix tells "Stress
 * Management" and "stress management" apart) or it is one of the tag's recorded
 * posts. A tag added in koott-b after the backup is found by its label's slug.
 *
 *   tagSlug("Children's Mental Health")   'children-s-mental-health'
 *   resolveTag('adhd', posts)              { slug: 'adhd', label: 'ADHD', posts: [...] }
 *   postsWithTag(posts, tag)               the posts that carry it, newest first
 *   tagsOfPost(post)                       the post's own tags as { slug, label, href }, in its order (D8)
 */
import { BLOG_TAGS, findBlogTag } from '@/data/blogTags';
import { newestFirst } from '@/lib/blog/page';

/** A label as Wix slugs it: lower case, every run of other characters one dash. */
export function tagSlug(label) {
  return String(label ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const labelsOf = (post) => (Array.isArray(post?.tags) ? post.tags : [])
  .map((t) => (typeof t === 'string' ? t : t?.label)).filter((t) => typeof t === 'string').map((t) => t.trim());

/** The tag a slug names: koott.in's, else one of the posts' labels that slugs to it; null when none does. */
export function resolveTag(slug, posts = []) {
  const known = findBlogTag(slug);
  if (known) return known;
  const s = String(slug ?? '');
  if (!s) return null;
  for (const post of posts) {
    const label = labelsOf(post).find((l) => tagSlug(l) === s);
    if (label) return { slug: s, label, posts: [] };
  }
  return null;
}

/** Does the post carry the tag? */
export function postHasTag(post, tag) {
  if (!post || !tag) return false;
  if (labelsOf(post).includes(String(tag.label).trim())) return true;
  return Array.isArray(tag.posts) && tag.posts.includes(post.slug);
}

/** The posts that carry the tag, newest first. */
export function postsWithTag(posts, tag) {
  return (Array.isArray(posts) ? posts : []).filter((p) => postHasTag(p, tag)).sort(newestFirst);
}

/**
 * The tags a post carries, as its page lists them (D8; koott.in shows "Tags:"
 * under every post, each a link to /blog/tags/<slug>): its labels in its own
 * order, then any recorded tag that lists the post but whose label it lacks.
 * A label goes to koott.in's tag with that exact label (the one that lists this
 * post when two share it), else to its label's slug, unless that slug is a
 * different koott.in tag's (the link would open the wrong tag). Each tag once.
 * @returns {{ slug: string, label: string, href: string }[]}
 */
export function tagsOfPost(post) {
  if (!post) return [];
  const out = [];
  const seen = new Set();
  const add = (slug, label) => {
    if (!slug || seen.has(slug)) return;
    seen.add(slug);
    out.push({ slug, label, href: `/blog/tags/${slug}` });
  };
  const listsPost = (t) => Array.isArray(t.posts) && t.posts.includes(post.slug);
  for (const label of labelsOf(post)) {
    if (!label) continue;
    const known = BLOG_TAGS.find((t) => t.label === label && listsPost(t)) || BLOG_TAGS.find((t) => t.label === label);
    if (known) { add(known.slug, known.label); continue; }
    const slug = tagSlug(label);
    if (!findBlogTag(slug)) add(slug, label);
  }
  if (post.slug) BLOG_TAGS.filter(listsPost).forEach((t) => add(t.slug, t.label));
  return out;
}
