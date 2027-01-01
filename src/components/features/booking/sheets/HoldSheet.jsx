'use client';

import { Button } from '@/components/primitives/Button';
import { BookingSheet } from './BookingSheet';
import look from '../look/Look.module.css';

/**
 * "Still want 7:00 PM?" (1 Jan 2027 design; Figma 10902:9080): the time held on Review ran out.
 * Keep holds it again (someone else's by now: back to the times, usePayment's onTaken);
 * closing the sheet leaves Review as it is, and paying still works.
 */
export function HoldSheet({ open, timeText, minutes, keeping, onKeep, onOther, onClose }) {
  return (
    <BookingSheet
      isOpen={open} onClose={onClose} title={`Still want ${timeText}?`}
      description={`We held it for ${minutes} minute${minutes === 1 ? '' : 's'}. It’s still free.`}
    >
      <div className={look.buttons}>
        <Button kind="book" size="lg" fullWidth className={look.main} loading={keeping} onPress={onKeep}>{`Keep ${timeText}`}</Button>
        <Button kind="quiet" size="lg" fullWidth className={look.quiet} onPress={onOther}>Pick another time</Button>
      </div>
    </BookingSheet>
  );
}

export default HoldSheet;
