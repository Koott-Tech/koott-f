/**
 * The one check for a link staff typed into a Pages editor (story 2.2's rule,
 * shared by story 6.1): a stored address is shown only when it is a page on
 * this site (by lib/returnUrl's check) or an https: address on another site.
 * Anything else (javascript:, data:, http:, a protocol-relative "//host", a
 * backslash or control character, credentials in the URL) is dropped.
 *
 *   safeHref('/faq')                      { href: '/faq', external: false }
 *   safeHref('https://example.org/x')     { href: 'https://example.org/x', external: true }
 *   safeHref('javascript:alert(1)')       null
 *
 * Pure, with no server or browser code: the footer, About and FAQ (server)
 * and the editor's previews (client) share it.
 */

import { safeReturnPath } from '@/lib/returnUrl';

/** A made-up origin to resolve stored paths against (the check is "stays on this origin"). */
const SITE = 'https://koott.invalid';

/** Tabs, newlines, other control characters and backslashes: never in a stored address. */
const UNSAFE = /[\\\u0000-\u001F\u007F-\u009F]/;

/**
 * @param {unknown} raw
 * @returns {{ href: string, external: boolean } | null}
 */
export function safeHref(raw) {
  if (typeof raw !== 'string' || UNSAFE.test(raw)) return null;
  const value = raw.trim();
  if (!value) return null;
  if (/^https:/i.test(value)) {
    let url;
    try {
      url = new URL(value);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) return null;
    return { href: value, external: true };
  }
  const path = safeReturnPath(value, SITE);
  return path ? { href: path, external: false } : null;
}

export default safeHref;
