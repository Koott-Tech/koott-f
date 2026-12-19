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
import { HERO_LINES, HERO_LINE_MS, HERO_SEARCH, HERO_TAIL, HOME_H1, nextLine } from './homeContent';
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

/** Figma's search-sm (the list's own search glyph), drawn at `size`. */
function SearchMark({ size }) {
  return (
    <svg className={s.searchMark} viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">
      <path d="m17.5 17.5-2.9-2.9m1.57-3.77a5.33 5.33 0 1 1-10.67 0 5.33 5.33 0 0 1 10.67 0Z" />
    </svg>
  );
}

/**
 * Props: `onConsult()` (Consult a therapist; phones and tablets), and for the
 * laptop hero (D10.3, Figma 10759:5634): `onSearch()` (the search pill opens the
 * list's search overlay), `quick` ([{ label, pick }], heroQuick) and
 * `onQuick(pick)`. The laptop parts are drawn from 1100 only (CSS).
 */
export default function HomeHero({ onConsult, onSearch, quick = [], onQuick }) {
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
          sizes="(min-width: 1100px) 100vw, (min-width: 768px) 744px, 100vw"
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
            {/* The laptop's search and quick picks (Figma 10759:5638, 10762:5821). */}
            <div className={s.find}>
              <button type="button" className={s.searchPill} onClick={onSearch} aria-label="Search a concern, expert or name" aria-haspopup="dialog">
                <SearchMark size={22} />
                <span className={s.searchHint}>{HERO_SEARCH.hint}</span>
                <span className={s.searchGo}><SearchMark size={18} />{HERO_SEARCH.action}</span>
              </button>
              {quick.length > 0 && (
                <div className={s.quick} role="group" aria-label="Popular searches">
                  <span className={s.popular}>{HERO_SEARCH.popular}</span>
                  {quick.map((q) => (
                    <button type="button" key={q.label} className={s.quickChip} onClick={() => onQuick?.(q.pick)}>{q.label}</button>
                  ))}
                </div>
              )}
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
