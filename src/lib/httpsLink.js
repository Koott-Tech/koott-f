/**
 * The one check before koott-f opens a link it was given (story 10.2, SF-13): a
 * session's meeting link, a receipt's file. Only an absolute `https:` URL passes;
 * `javascript:`, `data:`, `http:`, a relative path, an unparsable string or nothing
 * at all does not, so nothing opens. koott-b refuses to save anything else too.
 */

/** The link itself (unchanged, as given) when it is an `https:` URL, else ''. */
export function httpsOnly(raw) {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (!value) return '';
  try {
    return new URL(value).protocol === 'https:' ? raw : '';
  } catch {
    return '';
  }
}

/** Open an `https:` link in a new tab; anything else opens nothing. Returns the window or null. */
export function openHttps(raw, features) {
  const href = httpsOnly(raw);
  if (!href || typeof window === 'undefined') return null;
  return features === undefined ? window.open(href, '_blank') : window.open(href, '_blank', features);
}
