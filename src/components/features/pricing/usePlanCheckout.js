'use client';

/**
 * Buying a Pricing plan (story 8.2, requirement 3; UJ-4 steps 1–3).
 *
 *   const checkout = usePlanCheckout({ user, onSignIn });
 *   checkout.open(plan)   the sheet opens on the plan (checkout_started, item kind plan)
 *   checkout.pay()        create-order → Razorpay → POST /payment/success
 *
 * Money (AD-15, 12.1's rule): the browser never decides a price. The order body
 * names the plan (`planSlug`) and carries the plan's displayed price only as the
 * check value koott-b compares (`amount`; PRICE_MISMATCH when it differs). No coupon
 * is ever sent (COUPON_NOT_ALLOWED). Razorpay opens with create-order's answer only:
 * its `orderId`, `amountInPaise` and `keyId` (no key from the browser's settings).
 * The signature is checked by koott-b when the payment is confirmed.
 *
 * Stages: 'review' (the plan, the bill, Pay) → 'paying' (order made, Razorpay open)
 * → 'confirming' (Razorpay said paid; koott-b confirms and grants) → 'ready' (the
 * plan is in the account) | 'pending' (paid, but the confirm didn't answer: the
 * webhook grants it, H82) | 'failed' (declined or closed: nothing granted).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { analyticsContext, reportPayment, track } from '@/analytics';
import { checkoutApi, paymentApi } from '@/lib/api/client';
import { publicApi } from '@/lib/api/public';
import { clearClientReads } from '@/lib/api/useApi';
import { orderRefusal } from '@/lib/orderRefusal';
import { clientTimeZone } from '@/lib/sessionSlots';
import { RAZORPAY_THEME_COLOUR } from '@/styles/paymentTheme';
import { loadRazorpay } from '@/components/features/booking/payment';
import { ITEM_KIND, usablePhone } from '@/components/features/booking/constants';

/** Booking's line for a staff account, said for plans (story 8.2 copy). */
export const NOT_A_CLIENT = 'Plans are bought from a client account. Please log out and sign in as a client.';
export const START_FAILED = 'We could not start the payment. Please try again.';

/** How many times the confirm is asked (koott-b answers the same purchase on a replay). */
const CONFIRM_TRIES = 3;
const CONFIRM_WAIT_MS = 12000;

const valueOf = (plan) => Number(plan?.price) || 0;

/** POST /payment/success until it names the purchase: { purchase, notPaid }, the purchase null when it never does. */
async function confirmPlan(ids) {
  // koott-b said 402 NOT_PAID: Razorpay has not confirmed the payment (7.3). An answer that
  // tells nothing (503, a time-out) does not take that back; only the purchase does.
  let notPaid = false;
  for (let i = 0; i < CONFIRM_TRIES; i += 1) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), CONFIRM_WAIT_MS);
    try {
      const res = await checkoutApi.confirm(ids, { signal: ctrl.signal });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.data?.planPurchase) return { purchase: json.data.planPurchase, notPaid: false };
      if (res.status === 402 && json?.code === 'NOT_PAID') notPaid = true;
      // A bad signature (400) will not get better by asking again.
      if (res.status === 400) break;
    } catch (_) { /* slow or offline: ask again */ } finally {
      clearTimeout(timer);
    }
    await new Promise((r) => { setTimeout(r, 1000 * (i + 1)); });
  }
  return { purchase: null, notPaid };
}

export function usePlanCheckout({ user, onSignIn }) {
  const [plan, setPlan] = useState(null);
  const [stage, setStage] = useState('review');
  const [error, setError] = useState('');
  /* PRICE_NOT_SET: no server price, so Pay can't work; the way on is chat. */
  const [blocked, setBlocked] = useState(false);
  const [purchase, setPurchase] = useState(null);
  /* With 'pending': koott-b said the payment is not confirmed, so "received" is not certain. */
  const [notPaid, setNotPaid] = useState(false);
  const [tax, setTax] = useState(null);
  const current = useRef(null);
  useEffect(() => { current.current = plan; }, [plan]);

  // GST (3.14): the bill's line, read when the sheet opens. Off when it can't be read.
  const slug = plan?.slug || null;
  useEffect(() => {
    if (!slug) return undefined;
    let off = false;
    publicApi.tax.setting()
      .then((json) => { if (!off) setTax(json?.data || null); })
      .catch(() => { if (!off) setTax(null); });
    return () => { off = true; };
  }, [slug]);

  const open = useCallback((next) => {
    current.current = next;
    setPlan(next);
    setStage('review');
    setError('');
    setBlocked(false);
    setPurchase(null);
    setNotPaid(false);
    track('checkout_started', { item_kind: ITEM_KIND.plan }, { value: valueOf(next) });
    loadRazorpay().catch(() => {});
  }, []);

  const close = useCallback(() => { current.current = null; setPlan(null); }, []);

  const pay = useCallback(async () => {
    const p = current.current;
    if (!p) return;
    if (!user) { onSignIn?.(p); return; }
    if (user.role && user.role !== 'client') { setError(NOT_A_CLIENT); return; }
    setStage('paying');
    setError('');
    try {
      const razorpayReady = loadRazorpay();
      const profile = user.profile || {};
      const name = [profile.first_name, profile.last_name].filter((v) => v && v !== 'Pending').join(' ').trim() || user.name || '';
      const answer = await paymentApi.createPaymentOrder({
        planSlug: p.slug,
        // The check value only: koott-b charges the plan's own price.
        amount: p.price,
        clientName: name || undefined,
        clientEmail: user.email || undefined,
        clientPhone: usablePhone(profile.phone_number || user.phone_number) || undefined,
        clientTimeZone: clientTimeZone(),
        analytics: analyticsContext(),
      });
      if (answer && answer.success === false) throw Object.assign(new Error(answer.message), { code: answer.code });
      const o = answer?.data ?? answer;
      if (!o?.orderId || !o?.keyId || !Number.isFinite(Number(o?.amountInPaise))) throw new Error(START_FAILED);
      await razorpayReady;
      const rz = new window.Razorpay({
        key: o.keyId,
        order_id: o.orderId,
        amount: o.amountInPaise,
        currency: o.currency || 'INR',
        name: 'Koott',
        image: `${window.location.origin}/favicon-512.png`,
        description: o.description || p.name,
        prefill: o.prefill || {},
        remember_customer: false,
        notes: o.notes || {},
        theme: { color: RAZORPAY_THEME_COLOUR },
        handler: async (resp) => {
          setStage('confirming');
          const { purchase: granted, notPaid: unconfirmed } = await confirmPlan({
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
          });
          reportPayment(resp.razorpay_order_id); // the ad platforms' count (story 6.1): koott-b says if it is paid
          // The account's reads are stale now (packages, sessions).
          clearClientReads().catch(() => {});
          if (current.current?.slug !== p.slug) return;
          setPurchase(granted);
          setNotPaid(unconfirmed);
          setStage(granted ? 'ready' : 'pending');
        },
        modal: {
          ondismiss: () => {
            track('payment_dismissed');
            setStage((s) => (s === 'paying' ? 'failed' : s));
          },
        },
      });
      rz.on('payment.failed', (resp) => {
        const reason = String(resp?.error?.reason || resp?.error?.code || 'unknown').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 60);
        track('payment_attempt_failed', { code: /^[a-z]/.test(reason) ? reason : 'unknown' });
        setStage('failed');
        checkoutApi.reportFailure({ razorpay_order_id: resp?.error?.metadata?.order_id || o.orderId, error: resp?.error }).catch(() => {});
      });
      rz.open();
      track('payment_opened', { item_kind: ITEM_KIND.plan }, { value: valueOf(p) });
    } catch (e) {
      setStage('review');
      if (e?.status === 401) { onSignIn?.(p); return; }
      // create-order's refusals, by code, with koott-b's message (12.1's rule).
      const refusal = orderRefusal(e);
      if (refusal?.action === 'chat') { setBlocked(true); setError(refusal.message); return; }
      if (refusal) { setError(refusal.message); return; }
      setError(e?.message || START_FAILED);
    }
  }, [user, onSignIn]);

  return { plan, stage, error, blocked, purchase, notPaid, tax, open, close, pay };
}

export default usePlanCheckout;
