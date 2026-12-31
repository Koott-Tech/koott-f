'use client';

import { Button } from '@/components/primitives/Button';
import look from '../look/Look.module.css';
import { BookedState } from './BookedState';

/**
 * A session booked from a package already held: the same Booked moment and ticket as a paid
 * one. While sessions are left, "Book another session" stays under the main button.
 */
export function PackageBooked({ booked, ticket, onSession, onClose, onAnother }) {
  return (
    <BookedState
      booked={booked} ticket={ticket} onSession={onSession} onClose={onClose}
      more={booked?.left > 0 ? (
        <Button kind="ghost" size="lg" fullWidth className={look.text} onPress={onAnother}>{`Book another session (${booked.left} left)`}</Button>
      ) : null}
    />
  );
}

export default PackageBooked;
