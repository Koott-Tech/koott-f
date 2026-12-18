/**
 * /plans-pricing's built-in copy: the intro and the fine print. Since story
 * 8.1 the plans themselves are koott-b data (the `plans` table, migration
 * 0047, seeded from the list that was here; edited on /admin/plans), read by
 * the page through lib/plans. The two notes on how that list departed from the
 * live koott.in widget (placeholder bullets dropped; the 3 Session Pack's ₹280
 * shown as "Contact us") moved to 0047's comment.
 */

import { CANCELLATION_RULE, REFUND_RULE } from '@/lib/policy';

/**
 * The page's built-in intro and fine print. The admin "Pages → Pricing" editor
 * stores changes under site-config `site_pricing`, merged over this one
 * top-level section at a time (lib/siteContent.js). A `plans` list stored there
 * by the old editor is ignored (left in the database).
 */
export const PRICING_DEFAULTS = {
  intro: {
    title: 'Choose your pricing plan',
    lead: 'Pay for one session at a time, or take a package and keep the same therapist through it. Every plan is with a licensed Malayali psychologist.',
  },
  fine: `Prices are per person and include GST where applicable. ${CANCELLATION_RULE} ${REFUND_RULE} See our refund policy.`,
};

export default PRICING_DEFAULTS;
