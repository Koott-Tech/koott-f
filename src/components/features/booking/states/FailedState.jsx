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

/**
 * Payment didn't go through. The head is Figma 10280:31873's (story 4.2, the 17 Dec
 * Figma rule): the warm band, the soft amber badge on its edge, the centred heading
 * and note. What sits under it is today's in the flow (4.3 owns those): the slot,
 * the held slot counted down, Try again and another method (`onOther`).
 *
 * `retryHref` (the /payment/failure page): one "Try again" (B9) as a link, in the
 * sticky bar at the foot, as Figma draws it. The page passes no slot and no hold.
 */
export function FailedState({ slotText, planText, heldLeft, heldText, paying, onRetry, onOther, retryHref }) {
  return (
    <div className={clsx(s.failed, retryHref && s.isPage)} data-booking-state="failed">
      <span className={s.failBand} aria-hidden="true" />
      <span className={s.failBadge}>{BADGE}</span>
      <div className={s.failText}>
        <h1 className={s.failH}>Payment didn&rsquo;t go through</h1>
        <p className={s.failP}>No money was taken. If your bank deducted anything, it is usually returned within 5 to 7 working days.</p>
      </div>
      {slotText && (
        <div className={s.box}>
          <span className={s.boxText}>
            <span className={s.boxT}>{slotText}</span>
            <span className={s.boxS}>{planText}</span>
          </span>
        </div>
      )}
      {heldLeft && (
        <div className={s.box}>
          <span className={s.boxText}>
            <span className={s.boxT}>We are holding your slot</span>
            <span className={s.boxS}>{heldText}</span>
          </span>
          <span className={s.count}>{heldLeft}</span>
        </div>
      )}
      {retryHref ? (
        <div className={s.failBar}>
          <Button size="lg" fullWidth href={retryHref}>Try again</Button>
        </div>
      ) : (
        <div className={s.actions}>
          <Button size="lg" fullWidth isDisabled={paying} onPress={onRetry}>{paying ? 'Starting payment…' : 'Try again'}</Button>
          {onOther ? <Button kind="quiet" size="lg" fullWidth onPress={onOther}>Use another payment method</Button> : null}
        </div>
      )}
    </div>
  );
}

export default FailedState;
