'use client';

/**
 * Three promises under a booking step (31 Dec design, Figma 10901:7329): a full refund,
 * a free move, privacy. One shows at a time for 5 s; a swipe moves them, and any touch,
 * scroll or key stops the turning for good. With reduced motion they only move by hand.
 *
 *   <PromiseCards firstName="Irene" />
 */

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { prefersReducedMotion } from '@/lib/motion';
import { CANCEL_WINDOW_HOURS } from '@/lib/policy';
import { useSnapRail } from '@/lib/useSnapRail';
import styles from './PromiseCards.module.css';

export const PROMISE_MS = 5000;

const cardsFor = (firstName) => [
  { id: 'refund', title: '100% refund', text: `Cancel ${CANCEL_WINDOW_HOURS} hours before, get it all back.` },
  { id: 'move', title: 'Plans changed? Move it free', text: `Pick a new time up to ${CANCEL_WINDOW_HOURS} hours before.` },
  { id: 'lock', title: `Only you and ${firstName || 'your therapist'}`, text: 'Nothing is ever recorded.' },
];

export function PromiseCards({ firstName = '', className }) {
  const cards = cardsFor(firstName);
  const { rail, active, goTo } = useSnapRail();
  const stopped = useRef(false);
  const stop = () => { stopped.current = true; };

  useEffect(() => {
    if (prefersReducedMotion() || typeof rail.current?.scrollTo !== 'function') return undefined;
    const timer = setTimeout(() => {
      if (!stopped.current && document.visibilityState === 'visible') goTo((active + 1) % cards.length);
    }, PROMISE_MS);
    return () => clearTimeout(timer);
  }, [active, goTo, rail, cards.length]);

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
            <Image className={styles.art} src={`/design/objects/${c.id}.webp`} alt="" width={74} height={74} style={{ width: 74, height: 74 }} />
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
