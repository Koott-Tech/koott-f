/**
 * Where to send someone back to after signing in — always a page on Koott
 * (story 10.1, SF-02). One check for every such address: the Google callback's
 * returnUrl, its auth_return_url sessionStorage value and referrer fallback,
 * and staffDestination's ?next=.
 *
 * The address is resolved against this site's origin and must stay on it. A
 * backslash, tab, newline or other control character refuses it outright:
 * browsers read "/\evil.example" as "//evil.example" (another site) and drop
 * tabs and newlines, so "/\t/evil.example" is another site too.
 */

const UNSAFE = /[\\\u0000-\u001F\u007F]/;

const thisOrigin = () => (typeof window !== 'undefined' ? window.location.origin : undefined);

/**
 * The path (with query and hash) of `raw` when it is a page on `origin`, else null.
 * @param {unknown} raw
 * @param {string} [origin] this site (window.location.origin by default)
 * @returns {string | null}
 */
export function safeReturnPath(raw, origin = thisOrigin()) {
  if (typeof raw !== 'string' || !raw || !origin) return null;
  if (UNSAFE.test(raw)) return null;
  let url;
  try {
    url = new URL(raw, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || !/^https?:$/.test(url.protocol)) return null;
  // "/.//evil.example" is this site, but its path alone is "//evil.example": another one.
  if (url.pathname.startsWith('//')) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

const CALLBACK_PATH = '/auth/callback';

/**
 * Where the full-page Google callback sends someone: the returnUrl it was
 * given, else the auth_return_url kept before the redirect, else the Koott page
 * they came from — each only when it is a Koott page, else "/". Never the
 * callback itself.
 * @param {{ returnUrl?: string | null, storedUrl?: string | null, referrer?: string | null, origin?: string }} o
 * @returns {string}
 */
export function callbackRedirect({ returnUrl, storedUrl, referrer, origin = thisOrigin() } = {}) {
  let path;
  if (returnUrl) path = safeReturnPath(returnUrl, origin);
  else if (storedUrl) path = safeReturnPath(storedUrl, origin);
  else if (referrer) path = safeReturnPath(referrer, origin);
  if (!path) return '/';
  const pathname = path.split(/[?#]/)[0];
  if (pathname === CALLBACK_PATH || pathname.startsWith(`${CALLBACK_PATH}/`)) return '/';
  return path;
}
