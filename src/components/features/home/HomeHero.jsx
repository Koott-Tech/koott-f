'use client';

/**
 * Home's hero (D2.1, D2.5; Figma "Hero" 10704:14787 in the confirmed frame 10699:12890).
 *
 * The 418-tall sky card (sky only: the photo's hills sit below the card's edge):
 * the page's one h1 in a frosted pill (the SEO doc's line, longer than Figma's
 * "Kerala’s First Online Counselling Platform", so it is set smaller on narrow
 * phones to stay on one line, D9.2), the
 * headline (a regular first line, turning every 3 s through HERO_LINES with a
 * soft crossfade, H1b, over a bold "with koott"), and "Consult a therapist".
 * Under the card, Figma's five-dot pager follows the turning line. The trust
 * badges follow the hero (TrustBadges).
 *
 * Every line is drawn at once in one grid cell, so the headline keeps the size
 * of its longest line and nothing below it moves when the line changes; only
 * opacity changes. Reduced motion: the first line stays and nothing turns. The
 * line also stops while the tab is hidden.
 *
 * Props: `onConsult()` (the button; Home scrolls to the list, D2.3).
 */

import { useEffect, useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { HERO_LINES, HERO_LINE_MS, HERO_TAIL, HOME_H1, nextLine } from './homeContent';
import s from './HomeHero.module.css';

/** The index of the line on show: 0 on the server and the first paint, then turning. */
export function useTurningLine(count, everyMs) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (typeof window === 'undefined' || count < 2) return undefined;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let timer = 0;
    const stop = () => { if (timer) { clearInterval(timer); timer = 0; } };
    const start = () => {
      stop();
      if (mq?.matches) { setI(0); return; }
      if (document.visibilityState === 'hidden') return;
      timer = setInterval(() => setI((n) => nextLine(n, count)), everyMs);
    };
    start();
    mq?.addEventListener?.('change', start);
    document.addEventListener('visibilitychange', start);
    return () => {
      stop();
      mq?.removeEventListener?.('change', start);
      document.removeEventListener('visibilitychange', start);
    };
  }, [count, everyMs]);
  return i;
}

export default function HomeHero({ onConsult }) {
  const on = useTurningLine(HERO_LINES.length, HERO_LINE_MS);
  return (
    <section className={s.hero} aria-labelledby="home-h1">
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
              {/* One line read out: the one on show. The others are drawn (for the
                  size) but hidden from screen readers. */}
              <span className={s.lines}>
                {HERO_LINES.map((line, n) => (
                  <span
                    key={line}
                    className={clsx(s.line, n === on && s.isOn)}
                    aria-hidden={n === on ? undefined : 'true'}
                    data-hero-line={n === on ? 'on' : undefined}
                    style={{ '--chars': line.length }}
                  >
                    {line}
                  </span>
                ))}
              </span>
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
