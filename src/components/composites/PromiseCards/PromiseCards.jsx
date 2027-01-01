'use client';

/**
 * Two promises under a booking step (1 Jan 2027 design, Figma 10901:7329): a full refund and
 * privacy. One shows at a time for 5 s; a swipe moves them, and any touch,
 * scroll or key stops the turning for good. With reduced motion they only move by hand.
 *
 *   <PromiseCards />
 */

import { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { KoottGlass } from '@/components/composites/KoottGlass';
import { prefersReducedMotion } from '@/lib/motion';
import { CANCEL_WINDOW_HOURS } from '@/lib/policy';
import { useSnapRail } from '@/lib/useSnapRail';
import styles from './PromiseCards.module.css';

export const PROMISE_MS = 5000;

const cards = [
  { id: 'refund', title: '100% refund', text: `No questions asked, until ${CANCEL_WINDOW_HOURS} hours before.` },
  { id: 'private', title: 'Private, always', text: 'What you share stays with your therapist.' },
];

export function PromiseCards({ className }) {
  const { rail, active, goTo } = useSnapRail();
  const stopped = useRef(false);
  const stop = () => { stopped.current = true; };

  useEffect(() => {
    if (prefersReducedMotion() || typeof rail.current?.scrollTo !== 'function') return undefined;
    const timer = setTimeout(() => {
      if (!stopped.current && document.visibilityState === 'visible') goTo((active + 1) % cards.length);
    }, PROMISE_MS);
    return () => clearTimeout(timer);
  }, [active, goTo, rail]);

  return (
    <div className={clsx(styles.promises, className)} data-promises="">
      <ul
        ref={rail} className={styles.rail} aria-label="What we promise" tabIndex={0}
        onPointerDown={stop} onTouchStart={stop} onWheel={stop} onKeyDown={stop} onFocus={stop}
      >
        {cards.map((c) => (
          <li key={c.id} className={styles.card} data-promise={c.id}>
            <span className={styles.words}>
              <span className={styles.title}>{c.title}</span>
              <span className={styles.text}>{c.text}</span>
            </span>
            <KoottGlass name={c.id} size={52} />
          </li>
        ))}
      </ul>
      <div className={styles.dots} aria-hidden="true">
        {cards.map((c, i) => <i key={c.id} data-on={i === active || undefined} />)}
      </div>
    </div>
  );
}

export default PromiseCards;
