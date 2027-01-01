'use client';

import { Button } from '@/components/primitives/Button';
import look from '../look/Look.module.css';
import { BookingSheet } from './BookingSheet';
import s from './FirstThreeSheet.module.css';

const STEPS = [
  ['Say hello', 'Share what’s on your mind'],
  ['Make sense', 'See what’s behind it'],
  ['Move ahead', 'Leave with a next step'],
];

/**
 * "Your first 3 sessions" (1 Jan 2027 design; Figma 10934:9540), from the strip on the
 * recommended plan: what each session is for, what one costs, and the plan itself.
 * `line` is "₹1,166 each. Use them within 3 months."
 */
export function FirstThreeSheet({ open, onClose, firstName, line, onChoose }) {
  return (
    <BookingSheet
      isOpen={open} onClose={onClose} className={s.sheet}
      title="Your first 3 sessions" description={`A gentle way to begin with ${firstName || 'your therapist'}.`}
    >
      <ol className={s.steps}>
        {STEPS.map(([name, text], i) => (
          <li key={name} className={s.step}>
            <span className={s.disc} aria-hidden="true">{i + 1}</span>
            <span>
              <span className={s.name}>{name}</span>
              <span className={s.text}>{text}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className={s.line}>{line}</p>
      <Button kind="book" size="lg" fullWidth className={look.main} onPress={onChoose}>Choose 3 sessions</Button>
    </BookingSheet>
  );
}

export default FirstThreeSheet;
