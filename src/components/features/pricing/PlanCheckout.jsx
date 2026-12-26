'use client';

/**
 * The plan checkout sheet (story 8.2, requirement 3). No Figma frame draws a plan
 * checkout: it is the Sheet primitive with Booking's Review parts (Figma 7858:85934:
 * the summary card's type, Bill / PriceRow, the lime "Pay ₹…"), Booking's Failed
 * words (10280:31873) and Booking's Booked tick, in the 12 Dec skin.
 *
 *   review      the plan's name, its sessions and validity as the data says them, the
 *               bill (the server's price; "Govt. Taxes" when GST is on) and one "Pay ₹…"
 *   paying      Pay says "Starting payment…" while the order is made and Razorpay opens
 *   confirming  "Payment received — confirming…" (Booking's words) while koott-b confirms
 *   ready       "Your plan is ready", "Valid until <date>", "Book a session", "See my plans"
 *   pending     paid, confirm not answered: "Payment received" (the webhook adds the plan, H82);
 *               when koott-b says Razorpay has not confirmed the payment (402 NOT_PAID):
 *               "Payment not confirmed yet", without the tick (5.7, the user's answer of 26 Dec)
 *   failed      "Payment didn't go through" with "Try again"; nothing was granted
 *
 * A PRICE_NOT_SET refusal shows koott-b's message and "Chat with us" in place of Pay.
 */

import { Sheet } from '@/components/primitives/Sheet';
import { Button } from '@/components/primitives/Button';
import { Spinner } from '@/components/primitives/Spinner';
import { Bill, PriceRow } from '@/components/composites/Bill';
import { FAILED_TEXT, FAILED_TITLE } from '@/components/features/booking/states/FailedState';
import { PAY_STAGE_TEXT } from '@/components/features/booking/constants';
import { taxFor } from '@/lib/bookingPrice';
import { whatsappUrl } from '@/lib/contact';
import { inr } from '@/lib/format';
import { planValidLine } from '@/lib/planPurchases';
import s from './Pricing.module.css';

/** The plan's facts as the data says them: "3 sessions", "Valid for 60 days". */
export function planFacts(plan) {
  const out = [];
  const n = Number(plan?.session_count);
  if (Number.isInteger(n) && n > 0) out.push(`${n} session${n === 1 ? '' : 's'}`);
  const d = Number(plan?.validity_days);
  if (Number.isInteger(d) && d > 0) out.push(`Valid for ${d} day${d === 1 ? '' : 's'}`);
  return out;
}

/** The WhatsApp line a plan that can't be bought online opens with. */
export const askAboutText = (name) => (name ? `Hi Koott, I'd like to know about the ${name} plan.` : "Hi Koott, I'd like to know about your plans.");

export const READY_TITLE = 'Your plan is ready';
export const PENDING_TITLE = 'Payment received';
export const PENDING_TEXT = 'We are adding the plan to your account. It will be in My plans in a few minutes.';
export const NOT_PAID_TITLE = 'Payment not confirmed yet';
export const NOT_PAID_TEXT = 'Razorpay has not confirmed this payment, so your plan is not added yet. If money left your account, we add the plan or send the money back. Please look at My plans in a few minutes before you pay again.';

const TICK = (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function PlanCheckout({ checkout }) {
  const { plan, stage, error, blocked, purchase, notPaid, tax } = checkout;
  const price = Number(plan?.price) || 0;
  const gst = taxFor(price, tax);
  const total = inr(gst.total);
  const busy = stage === 'paying';
  const open = Boolean(plan);

  let body;
  let footer = null;
  if (stage === 'ready' || stage === 'pending') {
    const unconfirmed = stage === 'pending' && notPaid;
    const valid = purchase ? planValidLine({ expires_at: purchase.expiresAt }) : '';
    body = (
      <div className={s.outcome} data-plan-checkout="ready">
        {unconfirmed ? null : <span className={s.tick}>{TICK}</span>}
        <h3 className={s.outcomeTitle}>{stage === 'ready' ? READY_TITLE : unconfirmed ? NOT_PAID_TITLE : PENDING_TITLE}</h3>
        <p className={s.outcomeText}>{stage === 'ready' ? (valid || plan?.name) : unconfirmed ? NOT_PAID_TEXT : PENDING_TEXT}</p>
      </div>
    );
    footer = (
      <div className={s.actions}>
        <Button size="lg" fullWidth href="/book-malayali-psychologists">Book a session</Button>
        <Button size="lg" fullWidth kind="secondary" href="/profile/packages">See my plans</Button>
      </div>
    );
  } else if (stage === 'failed') {
    body = (
      <div className={s.outcome} data-plan-checkout="failed">
        <span className={`${s.tick} ${s.failMark}`} aria-hidden="true">!</span>
        <h3 className={s.outcomeTitle}>{FAILED_TITLE}</h3>
        <p className={s.outcomeText}>{FAILED_TEXT}</p>
      </div>
    );
    footer = <Button size="lg" fullWidth onPress={checkout.pay}>Try again</Button>;
  } else if (stage === 'confirming') {
    body = (
      <div className={s.outcome} data-plan-checkout="confirming" aria-busy="true">
        <Spinner size={32} />
        <p className={s.outcomeText} role="status">{PAY_STAGE_TEXT.confirming}</p>
      </div>
    );
  } else {
    const facts = planFacts(plan);
    body = (
      <div className={s.review} data-plan-checkout="review">
        <div className={s.summary}>
          <p className={s.summaryName}>{plan?.name}</p>
          {facts.length ? <p className={s.summaryFacts}>{facts.join(' · ')}</p> : null}
        </div>
        <Bill total={total}>
          <PriceRow label={plan?.name || ''} value={inr(price)} strong />
          {gst.mode !== 'off' && <PriceRow label="Govt. Taxes" value={inr(gst.taxAmount)} tone="muted" tag />}
        </Bill>
        {error ? <p className={s.error} role="alert">{error}</p> : null}
      </div>
    );
    footer = blocked ? (
      <Button size="lg" fullWidth iconStart="message-circle-01" href={whatsappUrl(askAboutText(plan?.name))} target="_blank" rel="noopener noreferrer">
        Chat with us
      </Button>
    ) : (
      <Button size="lg" fullWidth isDisabled={busy} onPress={checkout.pay}>
        {busy ? 'Starting payment…' : `Pay ${total}`}
      </Button>
    );
  }

  return (
    <Sheet
      isOpen={open}
      onOpenChange={(next) => { if (!next) checkout.close(); }}
      title={plan?.name || 'Plan'}
      hideTitle={stage !== 'review'}
      footer={footer}
    >
      {body}
    </Sheet>
  );
}

export default PlanCheckout;
