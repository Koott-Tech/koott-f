/**
 * The query of a redirect a page answers itself: what the visitor's address said goes along, or an
 * ad's visit (gclid, gbraid, wbraid, fbclid, utm_*) is counted as coming from nowhere. The rules of
 * next.config.mjs do this by themselves.
 *
 *   searchOf(searchParams, used) → '' or '?a=1&b=2'
 *
 * searchParams: a page's (an object, a repeated name as a list) or a URL's own.
 * used: the names that did their work in finding the target, and stay behind.
 */
export function searchOf(searchParams, used = []) {
  const entries = searchParams instanceof URLSearchParams ? [...searchParams] : Object.entries(searchParams || {});
  const left = entries.filter(([name]) => !used.includes(name)).flatMap(([name, value]) => [value].flat().map((one) => [name, one ?? '']));
  return left.length ? `?${new URLSearchParams(left)}` : '';
}
