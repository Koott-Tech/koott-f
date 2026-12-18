'use client';

/**
 * "Recognised by" (D2.1, D2.5, H7; Figma 10699:13757 in the confirmed frame
 * 10699:12890). The logo cards slide left in one endless loop on the shared
 * marquee token (.km-loop-marquee, motion.css): two copies of the set, the
 * track moved by one set's width, so the seam never shows. Figma's three-dot
 * pager under it follows the loop: each dot is on for a third of one pass, on
 * the same clock (same duration, same play state), so it needs no script.
 *
 * Pausing (WCAG 2.2.2), with no visible button, as the frame has none: tapping
 * the strip stops it and tapping again starts it; it also stops while a pointer
 * is over it or focus is inside it. Keyboard and screen-reader users get a
 * Pause/Play toggle that is visually hidden until it has focus. Reduced motion:
 * the loop stands still, the first dot stays on and the one set scrolls
 * sideways by hand, as Figma's slider does.
 *
 * Only `approved` logos are drawn (homeContent RECOGNISED_LOGOS, each one waits
 * on written proof in the copy review). With none approved the section is not
 * drawn at all.
 *
 * Props: `logos` (the list; RECOGNISED_LOGOS by default).
 */

import { useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { RECOGNISED_LOGOS, shownLogos } from './homeContent';
import s from './RecognisedBy.module.css';

/** One card's width plus the gap after it (Figma: 152 + 12). */
const CARD_STEP = 164;
/** Figma's pager: three dots (10699:13830). */
const DOTS = 3;

function Shield() {
  return (
    <Image className={s.shield} src="/design/home4/logos/shield-tick.svg" alt="" width={26} height={26} unoptimized />
  );
}

function LogoCard({ logo, hidden = false }) {
  return (
    <li className={s.card} aria-hidden={hidden ? 'true' : undefined}>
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
  const [paused, setPaused] = useState(false);
  if (shown.length === 0) return null;
  return (
    <section className={s.section} aria-labelledby="home-recognised">
      <h2 className={s.heading} id="home-recognised">Recognised by</h2>
      <div className={clsx(s.slider, paused && s.isPaused)}>
        {/* Tapping the strip pauses and resumes it; the toggle below is the
            keyboard's way to do the same, so the strip itself takes no focus. */}
        <div className={s.viewport} onClick={() => setPaused((p) => !p)} data-recognised-strip>
          <ul
            className={clsx(s.track, 'km-loop-marquee')}
            style={{ '--km-marquee-distance': shown.length * CARD_STEP }}
          >
            {shown.map((l) => <LogoCard key={l.id} logo={l} />)}
            {/* The second copy, for the seamless loop: not read out, not drawn under reduced motion. */}
            {shown.map((l) => <LogoCard key={`${l.id}-again`} logo={l} hidden />)}
          </ul>
        </div>
        <div
          className={s.pager}
          aria-hidden="true"
          style={{ '--km-marquee-distance': shown.length * CARD_STEP, '--dots': DOTS }}
        >
          {Array.from({ length: DOTS }, (_, n) => (
            <i key={n} className={s.dot} style={{ '--dot': n }} />
          ))}
        </div>
        <button
          type="button"
          className={s.toggle}
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? 'Play' : 'Pause'} the logos
        </button>
      </div>
    </section>
  );
}
