'use client';

/**
 * The Koott promises between the 3rd and 4th therapist card on phones and tablets
 * (31 Dec, Figma "Promise carousel" 11098:16618): privacy first, then the full
 * refund, 338 wide with the next one peeking in, and a two-dot pager. They turn
 * on their own every 5 s; a touch, scroll, key or focus stops that for good, and
 * with reduced motion they only move by hand. Words: homeContent PROMISES.
 *
 * Props: `className` (Home's list places it).
 */

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { prefersReducedMotion } from '@/lib/motion';
import { useSnapRail } from '@/lib/useSnapRail';
import { PROMISES, PROMISE_TURN_MS } from './homeContent';
import s from './PromiseCarousel.module.css';

const ART = '/design/koott';

export default function PromiseCarousel({ className }) {
  const { rail, active, scrolls, goTo } = useSnapRail();
  const stopped = useRef(false);
  const stop = () => { stopped.current = true; };

  useEffect(() => {
    if (!scrolls || prefersReducedMotion()) return undefined;
    const timer = setTimeout(() => {
      if (!stopped.current && document.visibilityState === 'visible') goTo((active + 1) % PROMISES.length);
    }, PROMISE_TURN_MS);
    return () => clearTimeout(timer);
  }, [active, scrolls, goTo]);

  return (
    <div className={clsx(s.wrap, className)} data-home-promises="">
      <ul
        ref={rail}
        className={s.rail}
        aria-label="Koott promises"
        tabIndex={scrolls ? 0 : undefined}
        onPointerDown={stop}
        onTouchStart={stop}
        onWheel={stop}
        onKeyDown={stop}
        onFocus={stop}
      >
        {PROMISES.map((p) => (
          <li key={p.id} className={s.card} data-promise={p.id}>
            <span className={s.strip}>
              <Image src={`${ART}/promise-${p.id}-seal.svg`} alt="" width={15} height={15} style={{ width: 15, height: 15 }} unoptimized />
              Koott promise
            </span>
            <Image className={s.figure} src={`${ART}/promise-${p.id}-figure.svg`} alt="" width={338} height={114} style={{ width: 338, height: 114 }} unoptimized />
            <span className={s.words}>
              <span className={s.title}>{p.title}</span>
              <span className={s.note}>{p.note}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className={s.dots} aria-hidden="true">
        {PROMISES.map((p, i) => <i key={p.id} data-on={i === active || undefined} />)}
      </div>
    </div>
  );
}
