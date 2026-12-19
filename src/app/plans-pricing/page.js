/**
 * /plans-pricing — a thin route (story 8.2, requirement 1): the body is
 * features/pricing (PageHead, PlanGrid's PlanCard grid, the fine print, the plan
 * checkout). The plans are koott-b data (story 8.1: GET /api/plans through
 * lib/plans, cached 300 s under the `plans` tag, cleared by every staff change on
 * /admin/plans); the intro and the fine print are edited in "Pages → Pricing"
 * (site-config `site_pricing`, read by lib/pageContent under the `pages` tag) over
 * the defaults in data/pricingPlans.js. A `plans` list stored in `site_pricing`
 * is ignored. The page is the same for every visitor: revalidated, never dynamic
 * (AD-5); who is signed in is known only in the browser.
 */

import { Pricing } from '@/components/features/pricing';
import { mergeSiteContent } from '@/lib/siteContent';
import { readPageContent } from '@/lib/pageContent';
import { readPlans } from '@/lib/plans';
import { PRICING_DEFAULTS } from '@/data/pricingPlans';

const SITE = 'https://www.koott.in';

// Rebuilt at most every 5 minutes, and at once when koott-b clears `plans` or `pages`.
export const revalidate = 300;

export const metadata = {
  title: { absolute: 'Plans & Pricing | Koott' },
  description:
    'Online counselling plans from Koott — single sessions from ₹749 and multi-session packages with junior or senior Malayali psychologists.',
  alternates: { canonical: `${SITE}/plans-pricing` },
  openGraph: {
    title: 'Plans & Pricing | Koott',
    description: 'Online counselling plans and packages from Koott.',
    url: `${SITE}/plans-pricing`,
    type: 'website',
    siteName: 'Koott',
    images: [{ url: `${SITE}/og-image.jpg`, width: 1200, height: 630, alt: 'Koott' }],
  },
};

export default async function PlansPricingPage() {
  const [stored, { plans, unavailable }] = await Promise.all([readPageContent('site_pricing'), readPlans()]);
  const { intro, fine } = mergeSiteContent(PRICING_DEFAULTS, stored);
  return <Pricing intro={intro} plans={plans} fine={fine} unavailable={Boolean(unavailable)} />;
}
