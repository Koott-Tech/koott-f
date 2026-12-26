/**
 * Which pages under /dev a build opens (NEXT_PUBLIC_ENABLE_DEV_PAGES). On a developer's machine all of
 * them; a production build opens all with 'true' (the journeys' build), and the Google sign-in test page
 * alone with 'google-sign-in' (the beta, story 10.2). The release check refuses any value for production.
 * @param {string} page  the page's folder name
 */
export function isDevPageOpen(page) {
  if (process.env.NODE_ENV !== 'production') return true;
  const open = process.env.NEXT_PUBLIC_ENABLE_DEV_PAGES;
  return open === 'true' || (page === 'google-sign-in' && open === 'google-sign-in');
}
