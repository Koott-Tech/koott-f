'use client';

import { Button } from '@/components/primitives/Button';
import { Sheet } from '@/components/primitives/Sheet';
import { whatsappUrl } from '@/lib/contact';
import s from './Sheets.module.css';

/**
 * "Leaving already?" (Figma 1123:10602 steps, 1123:10485 review), today's words: a link
 * that leaves an unfinished booking asks once. On Review the slot is still reserved,
 * so it offers to cancel or carry on to payment; elsewhere WhatsApp or Continue.
 */
export function LeaveDialog({ open, onStay, review, name, slotText, onLeave, onPay }) {
  return (
    <Sheet isOpen={open} onOpenChange={(o) => { if (!o) onStay(); }} title="Leaving already?">
      <div className={s.body} data-leave-dialog="">
        <p className={s.p}>
          {review && slotText
            ? `Your booking with ${name} for ${slotText} is still reserved.`
            : 'Hey, it seems you haven\'t completed all the steps. Want to leave?'}
        </p>
        {review ? (
          <div className={s.actions}>
            <Button size="lg" onPress={() => { onStay(); onPay(); }}>Continue to payment</Button>
            <Button kind="secondary" size="lg" onPress={onLeave}>Cancel booking</Button>
          </div>
        ) : (
          <div className={s.actions}>
            <Button size="lg" onPress={onStay}>Continue</Button>
            <Button
              kind="secondary" size="lg" target="_blank" rel="noreferrer" onPress={onStay}
              href={whatsappUrl(`Hi Koott, I need help booking a session with ${name}.`)}
            >
              WhatsApp Us
            </Button>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export default LeaveDialog;
