/**
 * The visitor's country as the network in front of the site reports it (AD-4, story 1.3).
 * The one place that knows a host's location headers:
 *
 *   CloudFront   cloudfront-viewer-country
 *   Vercel       x-vercel-ip-country
 *
 * CloudFront's answer is used when it sent one, else Vercel's, else null. Both offer the
 * city too; it is not read, because Koott records countries only (koott-b 0086).
 *
 * No IP address is read. A request that reaches the server directly can carry its own copy
 * of these headers and cannot be told apart, so only the CDN may reach it (story 9.1).
 */
const SOURCES = ['cloudfront-viewer-country', 'x-vercel-ip-country'];

/** @param {Headers} headers @returns {{ country: string | null }} */
export function visitorPlace(headers) {
  const said = (SOURCES.map((name) => headers.get(name)).find(Boolean) || '').toUpperCase();
  return { country: /^[A-Z]{2}$/.test(said) ? said : null };
}
