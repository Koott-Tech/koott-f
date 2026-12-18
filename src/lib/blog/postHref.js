/**
 * A blog post's address, in one place. Every link to a post takes it from here:
 * koott.in's own Wix path, `/post/<slug>` (decision U1, story D6.1), served with a
 * self canonical; the old koott-f path /blog/<slug> answers one 308 to it.
 *
 *   postHref('ocd-self-test')   '/post/ocd-self-test'
 *   postHref('')                null (no slug, no link)
 */
export const POST_BASE = '/post';

export function postHref(slug) {
  const s = typeof slug === 'string' ? slug.trim() : '';
  return s ? `${POST_BASE}/${encodeURIComponent(s)}` : null;
}
