'use client';

import { Button } from '@/components/primitives/Button';
import { whatsappUrl } from '@/lib/contact';
import { NOT_BOOKABLE_TEXT, NOT_TAKING } from '@/lib/notBookable';
import { chatToBookText } from '@/lib/orderRefusal';
import s from './States.module.css';

/** The ways on: another therapist (not for sessions already paid for: the team moves those), or the team. */
export function NotBookableActions({ name, paid = false }) {
  return (
    <div className={s.actions}>
      {!paid && <Button size="lg" href="/book-malayali-psychologists">Choose another therapist</Button>}
      <Button
        kind={paid ? 'primary' : 'secondary'} size="lg" iconStart="message-circle-01"
        href={whatsappUrl(chatToBookText(name))} target="_blank" rel="noopener noreferrer"
      >
        Talk to our team
      </Button>
    </div>
  );
}

/** The same words and ways on inside another page (a client's own, hidden therapist's profile). */
export function NotBookableNote({ name, text = NOT_BOOKABLE_TEXT }) {
  return (
    <div className={s.note} data-not-bookable="">
      <p className={s.failP}>{text}</p>
      <NotBookableActions name={name} />
    </div>
  );
}

/**
 * Booking with a therapist who takes no bookings (story 2.4), in koott-b's words: no price,
 * no steps, nothing to pay. On the package-booked state's shape.
 */
export function NotBookable({ name, text, paid = false }) {
  return (
    <div className={s.done} data-booking-state="not-bookable">
      <h1 className={s.failH}>{NOT_TAKING}</h1>
      <p className={s.failP}>{text}</p>
      <NotBookableActions name={name} paid={paid} />
    </div>
  );
}

export default NotBookable;
