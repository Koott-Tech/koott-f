/**
 * A blog post's address, in one place. Every link to a post takes it from here,
 * so the move to the Wix path (`/post/<slug>`, decision U1, story D6.1) is a
 * change to this one function.
 *
 *   postHref('ocd-self-test')   '/blog/ocd-self-test'
 *   postHref('')                null (no slug, no link)
 */
export const POST_BASE = '/blog';

export function postHref(slug) {
  const s = typeof slug === 'string' ? slug.trim() : '';
  return s ? `${POST_BASE}/${encodeURIComponent(s)}` : null;
}
