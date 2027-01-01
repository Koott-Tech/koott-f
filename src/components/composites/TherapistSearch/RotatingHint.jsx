'use client';

/**
 * RotatingHint (composites/TherapistSearch, D11.5): the search pill's hint on
 * Home and the listing. "Search for" holds still and the word after it turns:
 * therapists, concerns, conditions, feelings, experts, one every HINT_EVERY_MS.
 * The next word rises in from a soft blur while the last one lifts away (the
 * enter and exit tokens; leaving is quicker). Waits while the tab is hidden or
 * the pill is off screen; under reduced motion it stays "Search for therapists".
 *
 *   <TherapistSearch hint={<RotatingHint />} … />
 *
 * The pill is a button with its own aria-label, so this is only drawn.
 */

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import s from './RotatingHint.module.css';

export const HINT_LEAD = 'Search for';
export const HINT_WORDS = ['therapists', 'concerns', 'conditions', 'feelings', 'experts'];
export const HINT_EVERY_MS = 3200; // a calmer pace to go with the slower turn (user, 19 Dec; was 2500)

export function RotatingHint({ lead = HINT_LEAD, words = HINT_WORDS, every = HINT_EVERY_MS, className }) {
  const [step, setStep] = useState(0);
  const ref = useRef(null);
  const many = words.length > 1;

  useEffect(() => {
    if (!many || typeof window === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let onScreen = true;
    let io = null;
    if (ref.current && typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; });
      io.observe(ref.current);
    }
    const id = window.setInterval(() => {
      if (document.hidden || !onScreen) return;
      setStep((n) => n + 1);
    }, every);
    return () => { window.clearInterval(id); io?.disconnect(); };
  }, [many, every]);

  const shown = step === 0 ? [0] : [step - 1, step];
  return (
    <span className={clsx(s.hint, className)} ref={ref}>
      {lead}
      {' '}
      <span className={s.slot}>
        {shown.map((n) => {
          let state = null;
          if (step > 0) state = n === step ? s.isEntering : s.isLeaving;
          return (
            <span key={n} className={clsx(s.word, state)} aria-hidden={state === s.isLeaving || undefined}>
              {words[n % words.length]}
            </span>
          );
        })}
      </span>
    </span>
  );
}

export default RotatingHint;
