'use client';

import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import s from './States.module.css';

/* The soft badge of Figma 10280:31873 ("Verified badge (soft)"): a white ripple, the
   cream core and the "!" mark, drawn with the tokens. */
const BADGE = (
  <svg viewBox="0 0 160 160" width="160" height="160" aria-hidden="true" focusable="false">
    <circle className={s.failRipple} cx="80.2" cy="80.2" r="61.97" />
    <circle className={s.failCore} cx="80.2" cy="80.2" r="43.75" />
    <path
      className={s.failMark}
      fillRule="evenodd"
      clipRule="evenodd"
      d="M80.2 99.1352C69.742 99.1352 61.2641 90.6573 61.2641 80.1993C61.2641 69.7412 69.742 61.2633 80.2 61.2633C90.658 61.2633 99.1359 69.7412 99.1359 80.1993C99.1359 90.6573 90.658 99.1352 80.2 99.1352ZM80.2 88.8065C79.2493 88.8065 78.4785 88.0358 78.4785 87.085C78.4785 86.1343 79.2493 85.3636 80.2 85.3636H80.2172C81.1679 85.3636 81.9387 86.1343 81.9387 87.085C81.9387 88.0358 81.1679 88.8065 80.2172 88.8065H80.2ZM81.9214 80.1993C81.9214 81.15 81.1507 81.9207 80.2 81.9207C79.2493 81.9207 78.4785 81.15 78.4785 80.1993V73.3135C78.4785 72.3627 79.2493 71.592 80.2 71.592C81.1507 71.592 81.9214 72.3627 81.9214 73.3135V80.1993Z"
    />
  </svg>
);

/** The Failed state's words (story 4.2, 3.3's note); Pricing's checkout sheet says the same (story 8.2). */
export const FAILED_TITLE = 'Payment didn\u2019t go through';
export const FAILED_TEXT = 'No money was taken. If your bank deducted anything, it is usually returned within 5 to 7 working days.';

/**
 * Payment didn't go through: Figma 10280:31873 ("12 · Payment failed"; stories 4.2, 4.3).
 * The warm band, the soft amber badge on its edge, the centred heading and note; in
 * the flow, the slot card (the date and time, the plan, the paid price and the struck
 * full price) with the hold strip attached under it while koott-b still holds the
 * slot ("No worries! We are holding your slot for mm:ss", gone at 00:00); and one
 * action only, the sticky lime "Try again" (B9). The way back to Review is the
 * header's Back (and Esc), not a button here.
 *
 *   flow   <FailedState slotText planText price wasPrice heldLeft paying onRetry headingRef />
 *   page   <FailedState retryHref="/book/<slug>" />   (/payment/failure: no card, no strip)
 *
 * `heldLeft` is holdClock's "mm:ss", or '' (run out, or the order carried no hold).
 * `headingRef` lets the flow move focus to the heading when the state opens (3.11).
 */
export function FailedState({
  slotText, planText, price, wasPrice, heldLeft, paying, onRetry, retryHref, headingRef,
}) {
  return (
    <div className={clsx(s.failed, retryHref && s.isPage)} data-booking-state="failed">
      <span className={s.failBand} aria-hidden="true" />
      <span className={s.failBadge}>{BADGE}</span>
      <div className={s.failText}>
        <h1 ref={headingRef} tabIndex={-1} className={s.failH}>{FAILED_TITLE}</h1>
        <p className={s.failP}>{FAILED_TEXT}</p>
      </div>
      {!retryHref && slotText && (
        <div className={s.failSlot}>
          <div className={s.failCard} data-failed-slot="">
            <span className={s.failCardText}>
              <span className={s.failWhen}>{slotText}</span>
              {planText && <span className={s.failPlan}>{planText}</span>}
            </span>
            {price && (
              <span className={s.failPrices}>
                <span className={s.failPrice}>{price}</span>
                {wasPrice && <s className={s.failWas}>{wasPrice}</s>}
              </span>
            )}
          </div>
          {heldLeft && (
            <p className={s.failHold} data-hold-strip="">
              <span><b>No worries!</b> We are holding your slot for</span>
              <span className={s.failCount}>{heldLeft}</span>
            </p>
          )}
        </div>
      )}
      <div className={s.failBar} data-k-kb-bar="end">
        {retryHref ? (
          <Button size="lg" fullWidth className={s.retry} href={retryHref}>
            Try again
            <span className={clsx(s.sheen, 'km-loop-sheen')} aria-hidden="true" />
          </Button>
        ) : (
          <Button size="lg" fullWidth className={s.retry} isDisabled={paying} onPress={onRetry}>
            {paying ? 'Starting payment…' : 'Try again'}
            <span className={clsx(s.sheen, 'km-loop-sheen')} aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default FailedState;
