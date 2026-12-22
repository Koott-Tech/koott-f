/**
 * The visitor's country and city as the network in front of the site reports them
 * (AD-4, story 1.3). The one place that knows a host's location headers:
 *
 *   CloudFront   cloudfront-viewer-country, cloudfront-viewer-city
 *   Vercel       x-vercel-ip-country, x-vercel-ip-city
 *
 * CloudFront's answer is used when it sent either header, else Vercel's, else nulls. One
 * source answers for both: a country from one and a city from the other could be two
 * places. Both percent-encode a city that is not plain ASCII.
 *
 * No IP address is read. A request that reaches the server directly can carry its own copy
 * of these headers and cannot be told apart, so only the CDN may reach it (story 9.1).
 */
const SOURCES = [
  { country: 'cloudfront-viewer-country', city: 'cloudfront-viewer-city' },
  { country: 'x-vercel-ip-country', city: 'x-vercel-ip-city' },
];

const CITY_MAX = 60;

function cityOf(value) {
  if (!value) return null;
  let s = value;
  try { s = decodeURIComponent(value); } catch { /* keep raw */ }
  s = s.trim();
  return s && s.length <= CITY_MAX && /^[\p{L}\p{M} .'’-]+$/u.test(s) ? s : null;
}

function countryOf(value) {
  const s = (value || '').toUpperCase();
  return /^[A-Z]{2}$/.test(s) ? s : null;
}

/** @param {Headers} headers @returns {{ country: string | null, city: string | null }} */
export function visitorPlace(headers) {
  const source = SOURCES.find((s) => headers.get(s.country) || headers.get(s.city));
  if (!source) return { country: null, city: null };
  return { country: countryOf(headers.get(source.country)), city: cityOf(headers.get(source.city)) };
}
