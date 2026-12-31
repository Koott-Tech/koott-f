'use client';

import { Button } from '@/components/primitives/Button';
import look from '../look/Look.module.css';
import { PayOutcome } from './PayOutcome';

/** Paid, and the bank has not said so yet (31 Dec design; Figma 10903:8229). */
export function PendingState({ card = null, onCheck, onHome, headingRef }) {
  return (
    <PayOutcome
      state="pending" art="/design/objects/wait.webp" title="Your bank is taking a while" card={card} headingRef={headingRef}
      text="Please don’t pay again. We’ll WhatsApp you the moment it’s confirmed."
    >
      <Button kind="book" size="lg" fullWidth className={look.main} onPress={onCheck}>Check again</Button>
      <Button kind="ghost" size="lg" fullWidth className={look.text} onPress={onHome}>Go to home</Button>
    </PayOutcome>
  );
}

export default PendingState;
