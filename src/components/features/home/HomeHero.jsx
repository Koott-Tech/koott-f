'use client';

/**
 * Home's hero (D2.1, D2.5; Figma "Hero" 10704:14787 in the confirmed frame 10699:12890).
 *
 * The 418-tall sky card (sky only: the photo's hills sit below the card's edge):
 * the page's one h1 in a frosted pill (the SEO doc's line, longer than Figma's
 * "Kerala’s First Online Counselling Platform", so it is set smaller on narrow
 * phones to stay on one line, D9.2), the
 * headline (a regular first line, turning every 3 s through HERO_LINES, H1b,
 * each change a per-letter roll from the top (RollingLine), over a bold "with
 * koott" that stays still), and "Consult a therapist".
 * Under the card, Figma's five-dot pager follows the turning line. The trust
 * badges follow the hero (TrustBadges).
 *
 * The line's cell has a fixed height and the card's width, so nothing below it
 * moves when the line changes. Reduced motion: the first line stays and nothing
 * turns. The line also holds while the tab is hidden or the hero is off screen.
 *
 * Props: `onConsult()` (the button; Home scrolls to the list, D2.3).
 */

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { HERO_LINES, HERO_LINE_MS, HERO_TAIL, HOME_H1, nextLine } from './homeContent';
import RollingLine from './RollingLine';
import s from './HomeHero.module.css';

/**
 * The line on show and the one leaving: `{ on: 0, prev: -1 }` on the server and
 * the first paint, then turning every `everyMs`. It holds while the tab is
 * hidden or `ref`'s element is off screen; under reduced motion the first line
 * stays.
 */
export function useTurningLine(count, everyMs, ref) {
  const [state, setState] = useState({ on: 0, prev: -1 });
  useEffect(() => {
    if (typeof window === 'undefined' || count < 2) return undefined;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let timer = 0;
    let onScreen = true;
    const stop = () => { if (timer) { clearInterval(timer); timer = 0; } };
    const start = () => {
      stop();
      if (mq?.matches) { setState({ on: 0, prev: -1 }); return; }
      if (document.visibilityState === 'hidden' || !onScreen) return;
      timer = setInterval(() => setState(({ on }) => ({ on: nextLine(on, count), prev: on })), everyMs);
    };
    const el = ref?.current;
    const io = el && typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; start(); })
      : null;
    io?.observe(el);
    start();
    mq?.addEventListener?.('change', start);
    document.addEventListener('visibilitychange', start);
    return () => {
      stop();
      io?.disconnect();
      mq?.removeEventListener?.('change', start);
      document.removeEventListener('visibilitychange', start);
    };
  }, [count, everyMs, ref]);
  return state;
}

export default function HomeHero({ onConsult }) {
  const ref = useRef(null);
  const { on, prev } = useTurningLine(HERO_LINES.length, HERO_LINE_MS, ref);
  return (
    <section className={s.hero} aria-labelledby="home-h1" ref={ref}>
      <div className={s.card}>
        <Image
          className={s.photo}
          src="/design/home4/hero-sky.webp"
          alt=""
          width={1158}
          height={1410}
          sizes="(min-width: 768px) 744px, 100vw"
          preload
          fetchPriority="high"
        />
        <div className={s.copy}>
          <h1 className={s.h1} id="home-h1">{HOME_H1}</h1>
          <div className={s.body}>
            <p className={s.headline}>
              {/* The phrase on show is read out once, as text; its letters are not. */}
              <RollingLine lines={HERO_LINES} on={on} prev={prev} />
              {' '}
              <span className={s.tail}>{HERO_TAIL}</span>
            </p>
            <div className={s.actions}>
              <button type="button" className={s.consult} onClick={onConsult}>Consult a therapist</button>
            </div>
          </div>
        </div>
      </div>
      <div className={s.pager} aria-hidden="true">
        {HERO_LINES.map((line, n) => <i key={line} className={clsx(s.dot, n === on && s.isOn)}><b className={s.dotBar} /></i>)}
      </div>
    </section>
  );
}
