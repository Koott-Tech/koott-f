/**
 * What staff published in a Pages editor (`cms` key such as site_about,
 * site_faq), read once on the server (story 6.1, requirement 3; the footer's
 * pattern from story 2.2): through lib/api (`publicApi.siteConfig.get`), cached
 * for 300 seconds under the `pages` tag (a publish shows at once when koott-b
 * calls POST /api/revalidate with `pages`), with a 3 second limit. A server
 * fetch with no cookie and no Authorization header, so the page is the same for
 * every visitor and stays cacheable (AD-5, AD-8).
 *
 *   const stored = await readPageContent('site_faq');   // the stored object, or null
 *
 * Nothing stored, an error, a slow answer or a body of the wrong shape: null
 * (the page shows its built-in copy), with one `warn` through the server logger
 * (none for "nothing stored"). Never throws.
 *
 * Server only: it imports the server logger. Each page maps the object onto its
 * own blocks (lib/aboutContent, data/faqContent), field by field.
 */

import { publicApi } from '@/lib/api/public';
import { getLogger } from '@/lib/observability/server';

/** The cache lifetime (s) and time limit (ms), as the footer's. */
export const PAGE_REVALIDATE_S = 300;
export const PAGE_TIMEOUT_MS = 3000;

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/**
 * @param {string} key  the cms key (site_about, site_faq, …)
 * @returns {Promise<object|null>}
 */
export async function readPageContent(key) {
  const warn = (reason, extra = {}) => {
    getLogger().warn({ event: 'page_content_default', key, reason, ...extra }, 'Page content: showing the built-in copy');
  };
  let body;
  try {
    body = await publicApi.siteConfig.get(key, { revalidate: PAGE_REVALIDATE_S, timeout: PAGE_TIMEOUT_MS });
  } catch (err) {
    warn(err?.code === 'timeout' ? 'timeout' : 'unavailable', { status: err?.status ?? 0 });
    return null;
  }
  // koott-b: { success, message, data: { key, data } }, data null when nothing is stored.
  const answer = isObject(body) ? body.data : undefined;
  if (!isObject(answer)) {
    warn('shape');
    return null;
  }
  const stored = answer.data;
  if (stored === null || stored === undefined) return null;
  if (!isObject(stored)) {
    warn('shape');
    return null;
  }
  return stored;
}

export default readPageContent;
