'use client';

import { Button } from '@/components/primitives/Button';
import { whatsappUrl } from '@/lib/contact';
import look from '../look/Look.module.css';
import { PayOutcome } from './PayOutcome';

/** Pricing's checkout sheet says these (story 8.2); Booking's own words are below. */
export const FAILED_TITLE = 'Payment didn\u2019t go through';
export const FAILED_TEXT = 'No money was taken. If your bank deducted anything, it is usually returned within 5 to 7 working days.';

export const AGAIN_TITLE = 'Let’s try that once more';
/** The line under it. Only a time koott-b still holds is promised, to the second it ends. */
export const againText = (heldLeft) => `The payment didn’t go through${heldLeft ? `, but your time is still yours for ${heldLeft} more` : ''}. Any money taken comes back in 5 to 7 working days.`;

/**
 * The payment did not go through (31 Dec design; Figma 10903:8183). The way back to Review is
 * the header's Back (and Esc, useFailedWayBack).
 *
 *   flow   <FailedState card={{ photo, initials, when, line, price }} heldLeft paying onRetry headingRef />
 *   page   <FailedState retryHref="/book/<slug>" />   (/payment/failure)
 *
 * `heldLeft` is holdClock's "7:20", or '' (run out, or the order carried no hold).
 */
export function FailedState({ card = null, heldLeft = '', paying = false, onRetry, retryHref, headingRef }) {
  return (
    <PayOutcome state="failed" art="/design/objects/card.webp" title={AGAIN_TITLE} text={againText(heldLeft)} card={card} headingRef={headingRef}>
      {retryHref
        ? <Button kind="book" size="lg" fullWidth className={look.main} href={retryHref}>Try again</Button>
        : <Button kind="book" size="lg" fullWidth className={look.main} loading={paying} onPress={onRetry}>Try again</Button>}
      <Button
        kind="ghost" size="lg" fullWidth className={look.text} target="_blank" rel="noopener noreferrer"
        href={whatsappUrl('Hi Koott, my payment did not go through. Can you help me book?')}
      >
        Chat with our care team
      </Button>
    </PayOutcome>
  );
}

export default FailedState;
