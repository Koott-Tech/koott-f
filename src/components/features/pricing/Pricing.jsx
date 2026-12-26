'use client';

/**
 * /plans-pricing's body (story 8.2, requirement 1), on shared parts: PageHead,
 * PlanGrid's PlanCard grid (3.10's card) and the fine print, inside the marketing
 * frame (app/plans-pricing/layout.js), in the 12 Dec skin. Every word is today's:
 * the intro and fine print from "Pages → Pricing" (site_pricing over
 * PRICING_DEFAULTS), the plans as koott-b sends them (GET /api/plans, 8.1).
 *
 * Each card's button (requirement 2):
 *   buyable plan                 "Buy Now" → the login sheet when signed out (then on to
 *                                the checkout with no second tap), the checkout sheet
 *   per-session plan with price  "Buy Now" → the therapist list, as today
 *   anything else                "Ask about this plan" → WhatsApp (lib/contact)
 * No price staff have not set is shown ("Contact us"). `buyable` is koott-b's.
 *
 * The plans read failed (koott-b down while this page was built): the intro, then
 * StateBlock's error, whose Try again reads the plans again in the browser.
 *
 * `preview` (the "Pages → Pricing" editor): the same drawing, buttons that do nothing.
 */

import { REFUND_PATH } from '@/lib/wixPaths';
import { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import { UNSAFE_PortalProvider } from 'react-aria';
import AuthModal from '@/components/features/login/AuthModal';
import { PageHead } from '@/components/sections/PageHead';
import { PlanGrid } from '@/components/sections/PlanGrid';
import { StateBlock } from '@/components/composites/StateBlock';
import { track } from '@/analytics';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { publicApi } from '@/lib/api/public';
import { useApi } from '@/lib/api/useApi';
import { whatsappUrl } from '@/lib/contact';
import { ITEM_KIND } from '@/components/features/booking/constants';
import { PlanCheckout, askAboutText } from './PlanCheckout';
import { usePlanCheckout } from './usePlanCheckout';
import s from './Pricing.module.css';

export const LISTING = '/book-malayali-psychologists';

const noPrice = (p) => !(Number(p.price) > 0); // ₹0 too: koott-b sells no such plan

/** Turn the words "refund policy" in the fine print into the link (today's rule). */
function withRefundLink(text) {
  const parts = String(text || '').split(/(refund policy)/i);
  return parts.map((part, i) => (/^refund policy$/i.test(part)
    ? <Link key={i} className={s.link} href={REFUND_PATH}>{part}</Link>
    : part));
}

/** What a card's button does (requirement 2). */
export function planAction(plan) {
  if (plan.buyable === true) return 'buy';
  if (plan.kind === 'per_session' && !noPrice(plan)) return 'list';
  return 'ask';
}

/** A plan as PlanCard's props, with today's words. */
export function planCard(plan, { onBuy, preview = false } = {}) {
  const action = planAction(plan);
  const none = () => {};
  let cta;
  if (action === 'buy') cta = { label: 'Buy Now', onPress: preview ? none : () => onBuy?.(plan) };
  else if (action === 'list') cta = { label: 'Buy Now', href: LISTING };
  else cta = { label: 'Ask about this plan', href: whatsappUrl(askAboutText(plan.name)), external: true, quiet: true };
  return {
    key: plan.slug || plan.id || plan.name,
    name: plan.name,
    label: '',
    price: noPrice(plan) ? 'Contact us' : Number(plan.price),
    unit: noPrice(plan) ? '' : (plan.unit || ''),
    note: plan.note || '',
    includes: plan.features || [],
    highlight: Boolean(plan.highlight),
    look: 'dec12',
    cta,
  };
}

/** The cards, or StateBlock's error when the server could not read them. */
function Plans({ plans, unavailable, onBuy, preview }) {
  const [retrying, setRetrying] = useState(false);
  const read = useApi(retrying ? publicApi.plans.list : null);
  const fresh = read.data?.data?.plans;
  const shown = unavailable ? (Array.isArray(fresh) ? fresh : null) : plans;

  if (!shown) {
    const state = retrying && read.isLoading ? 'loading' : 'error';
    return (
      <StateBlock
        state={state}
        className={s.state}
        onRetry={() => { if (retrying) read.mutate(); else setRetrying(true); }}
      />
    );
  }
  return <PlanGrid cards={shown.map((p) => planCard(p, { onBuy, preview }))} />;
}

export default function Pricing({ intro = {}, plans = [], fine = '', unavailable = false, preview = false }) {
  const rootRef = useRef(null);
  const user = useOptionalAuth()?.user || null;
  const [authOpen, setAuthOpen] = useState(false);
  const [waiting, setWaiting] = useState(null);

  const signIn = useCallback((plan) => { setWaiting(plan); setAuthOpen(true); }, []);
  const checkout = usePlanCheckout({ user, onSignIn: signIn });

  const buy = useCallback((plan) => {
    track('plan_selected', { item_kind: ITEM_KIND.plan }, { value: Number(plan.price) || 0 });
    if (!user) { signIn(plan); return; }
    checkout.open(plan);
  }, [user, signIn, checkout]);

  return (
    <div ref={rootRef} className={s.page} data-k-skin="dec12" data-pricing="">
      <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
        <PageHead title={intro.title} lead={intro.lead} className={s.head} />
        <Plans plans={plans} unavailable={unavailable} onBuy={buy} preview={preview} />
        {fine ? <p className={s.fine}>{withRefundLink(fine)}</p> : null}
        {preview ? null : (
          <>
            <PlanCheckout checkout={checkout} />
            <AuthModal
              open={authOpen}
              preventReload
              onClose={() => { setAuthOpen(false); setWaiting(null); }}
              onAuthSuccess={() => {
                // Signed in: straight on to the checkout of the plan they chose (no second tap).
                const plan = waiting;
                setAuthOpen(false);
                setWaiting(null);
                if (plan) checkout.open(plan);
              }}
            />
          </>
        )}
      </UNSAFE_PortalProvider>
    </div>
  );
}
