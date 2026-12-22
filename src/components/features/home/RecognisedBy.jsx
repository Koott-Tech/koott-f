'use client';

/**
 * "Recognised by" (D2.1, D2.5, H7; D11.6: Figma 10707:12416 in the Home phone
 * frame 10707:11449). The logo cards sit in a row that scrolls sideways under
 * the finger, as Figma's slider does: the browser's own scrolling (momentum on
 * touch, the trackpad on a laptop), each card snapping to the 16 gutter. Its
 * three-dot pager (10707:12489) follows the scroll: the dot for the part of the
 * row in view is the long forest one. Where every card fits (a wide screen),
 * there is nothing to scroll and the pager is not drawn.
 *
 * Only `approved` logos are drawn (homeContent RECOGNISED_LOGOS, each on the
 * copy review list). With none approved the section is not drawn at all.
 *
 * Props: `logos` (the list; RECOGNISED_LOGOS by default).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { RECOGNISED_LOGOS, shownLogos } from './homeContent';
import s from './RecognisedBy.module.css';

/** Figma's pager: three dots (10707:12489). */
const DOTS = 3;

/** Which of `dots` dots is on for a row scrolled `left` of `max` px (0 when it cannot scroll). */
export function activeDot(left, max, dots = DOTS) {
  if (!(max > 0) || dots < 2) return 0;
  const p = Math.min(1, Math.max(0, left / max));
  return Math.round(p * (dots - 1));
}

function Shield() {
  return (
    <Image className={s.shield} src="/design/home4/logos/shield-tick.svg" alt="" width={26} height={26} unoptimized />
  );
}

function LogoCard({ logo }) {
  return (
    <li className={s.card}>
      <span className={s.logo}>
        {logo.src ? (
          <Image
            className={s.logoImg}
            src={logo.src}
            alt=""
            width={logo.w}
            height={logo.h}
            style={{ width: logo.w, height: logo.h }}
            unoptimized={logo.src.endsWith('.svg')}
          />
        ) : (
          <span className={clsx(s.mark, logo.mark.length > 6 && s.isLong)}>
            <Shield />
            {logo.mark}
          </span>
        )}
      </span>
      <span className={s.name}>{logo.name}</span>
    </li>
  );
}

export default function RecognisedBy({ logos = RECOGNISED_LOGOS }) {
  const shown = shownLogos(logos);
  const rowRef = useRef(null);
  const [dot, setDot] = useState(0);
  const [scrolls, setScrolls] = useState(true);

  const measure = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setScrolls(max > 1);
    setDot(activeDot(el.scrollLeft, max));
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return undefined;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => { frame = 0; measure(); });
    };
    measure();
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [measure, shown.length]);

  if (shown.length === 0) return null;
  return (
    <section className={s.section} aria-labelledby="home-recognised">
      <h2 className={s.heading} id="home-recognised">Recognised by</h2>
      <div className={s.slider}>
        {/* Focusable while it scrolls, so the arrow keys move it (a scrollable region needs keyboard access). */}
        <ul className={s.row} ref={rowRef} tabIndex={scrolls ? 0 : undefined} aria-labelledby="home-recognised" data-recognised-strip="">
          {shown.map((l) => <LogoCard key={l.id} logo={l} />)}
        </ul>
        {scrolls && (
          <div className={s.pager} aria-hidden="true">
            {Array.from({ length: DOTS }, (_, n) => (
              <i key={n} className={clsx(s.dot, n === dot && s.isOn)} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
