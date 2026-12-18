/**
 * What Home's lower sections read from koott-b (D2.4), on the server, so both
 * arrive inside the HTML and nothing below the list moves when they land:
 *
 *  - the "From ₹…" prices of Our Services (GET /public/services/prices, D0.2;
 *    decision H5: never a price written into the page);
 *  - the newest posts for Latest articles (GET /blogs, the list /blog reads).
 *
 * Either read failing (5 s at most) gives its empty value: the service cards
 * then show without "From ₹" and Latest articles is not drawn.
 */

import { publicApi, SERVICE_KEYS } from '@/lib/api/public';
import { toRows } from '@/components/features/blog/cards';

/** koott-b keeps the prices for 10 minutes; the posts change when an editor publishes. */
export const PRICES_TTL_S = 600;
export const POSTS_TTL_S = 300;
export const LATEST_COUNT = 3;

const quiet = (promise) => promise.catch(() => null);

/** { individual: 1299, couple: null, … } — every service key, a positive number or null. */
export function pricesOf(json) {
  const raw = json?.data?.prices || {};
  return Object.fromEntries(SERVICE_KEYS.map((k) => {
    const n = typeof raw[k] === 'number' ? raw[k] : Number.NaN;
    return [k, Number.isFinite(n) && n > 0 ? n : null];
  }));
}

/** The newest posts as Latest articles draws them: [{ slug, title, image }], at most `count`. */
export function latestOf(json, count = LATEST_COUNT) {
  const rows = json?.data?.blogs || json?.blogs || (Array.isArray(json?.data) ? json.data : []);
  return toRows(rows).slice(0, count).map(({ slug, title, image }) => ({ slug, title, image }));
}

/** → { prices, articles } for Home (src/app/page.js). */
export async function getHomeSections() {
  const [pricesJson, postsJson] = await Promise.all([
    quiet(publicApi.services.prices({ revalidate: PRICES_TTL_S, timeout: 5000 })),
    quiet(publicApi.blogs.list({ limit: LATEST_COUNT, revalidate: POSTS_TTL_S, timeout: 5000 })),
  ]);
  return { prices: pricesOf(pricesJson), articles: latestOf(postsJson) };
}
