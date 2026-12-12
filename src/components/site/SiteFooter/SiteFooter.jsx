/**
 * The site footer as routes wear it (story 2.2, requirements 1 and 3): reads
 * what staff published in the admin "Pages → Footer" editor (`site_footer`)
 * once on the server and draws it through SiteFooterView.
 *
 * The read goes through lib/api (`publicApi.siteConfig.get`), cached for 300
 * seconds under the `pages` tag (koott-b answers it with s-maxage=300; a publish
 * shows within five minutes, or at once when POST /api/revalidate expires
 * `pages`), with a 3 second limit. It is a server fetch with no cookie and no
 * Authorization header, so the footer is the same for every visitor and public
 * pages stay cacheable (AD-5, AD-8).
 *
 * Nothing stored, an error, a slow answer or a body of the wrong shape: today's
 * footer, with one `warn` through the server logger (none for "nothing stored").
 *
 * Server only: it imports the server logger. Client components draw
 * SiteFooterView (today's footer) instead; see PageShell / ClientPageShell.
 *
 *   <SiteFooter />
 */

import { publicApi } from '@/lib/api/public';
import { getLogger } from '@/lib/observability/server';
import { DEFAULT_CONTENT, footerContent } from './footerContent';
import { SiteFooterView } from './SiteFooterView';

/** The footer's cache lifetime (s) and time limit (ms). */
export const FOOTER_REVALIDATE_S = 300;
export const FOOTER_TIMEOUT_MS = 3000;
export const FOOTER_KEY = 'site_footer';

const warn = (reason, extra = {}) => {
  getLogger().warn({ event: 'site_footer_default', reason, ...extra }, 'Footer: showing the built-in footer');
};

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/**
 * The footer's content: the published `site_footer` over today's, or today's.
 * Never throws.
 */
export async function readFooterContent() {
  let body;
  try {
    body = await publicApi.siteConfig.get(FOOTER_KEY, { revalidate: FOOTER_REVALIDATE_S, timeout: FOOTER_TIMEOUT_MS });
  } catch (err) {
    warn(err?.code === 'timeout' ? 'timeout' : 'unavailable', { status: err?.status ?? 0 });
    return DEFAULT_CONTENT;
  }
  // koott-b: { success, message, data: { key, data } }, data null when nothing is stored.
  const answer = isObject(body) ? body.data : undefined;
  if (!isObject(answer)) {
    warn('shape');
    return DEFAULT_CONTENT;
  }
  const stored = answer.data;
  if (stored === null || stored === undefined) return DEFAULT_CONTENT;
  if (!isObject(stored)) {
    warn('shape');
    return DEFAULT_CONTENT;
  }
  try {
    return footerContent(stored);
  } catch {
    warn('shape');
    return DEFAULT_CONTENT;
  }
}

export async function SiteFooter({ className, overlap = 0 }) {
  const content = await readFooterContent();
  return <SiteFooterView content={content} className={className} overlap={overlap} />;
}

export default SiteFooter;
