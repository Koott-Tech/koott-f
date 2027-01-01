'use client';

/**
 * Home's hero (D2.1, D2.5; Figma "Hero" 10704:14787 in the confirmed frame 10699:12890;
 * D11.2 Figma 10707:11472).
 *
 * The 412-tall sky card (31 Dec, Figma 10872:5741): the headline (a regular
 * first line that folds through HERO_LINES with FoldText, over a bold "with
 * koott" that stays still) and "Consult a therapist" in its middle, and the
 * page's one h1 ("Kerala’s First Online Counselling Platform", D11.2) in a
 * frosted strip along its foot; on a laptop it stays the pill over the headline. The trust badges follow
 * the hero (TrustBadges). Figma's five-dot pager is hidden (SHOW_HERO_PAGER).
 *
 * D11.2:
 * - Two versions, the calm sky and Christmas (1 Dec – 6 Jan in Kolkata, or
 *   ?hero=christmas / ?hero=sky; lib/heroSeason). The markup is the same for
 *   both: CSS shows the festive layer (a dusk tint, snow on the hills, warm
 *   lights) from html[data-k-hero="christmas"], so nothing here reads the clock.
 * - The sky drifts: the photo sways slowly side to side and a soft cloud band
 *   slides across under it (transform only).
 * - The entrance (after hinge.co): once the preloader lifts (or at once when
 *   there is none), the sky eases in from a slight scale and blur, the two
 *   headline lines rise out of their masks a little apart, then the tag and
 *   the button. html[data-k-hero-enter] drives it (lib/heroSeason); the line
 *   starts folding only after it.
 *
 * The line's cell has a fixed height and the card's width, so nothing below it
 * moves when the line changes. Reduced motion: no entrance, no drift, and the
 * line swaps as plain text. The line also holds while the tab is hidden or the
 * hero is off screen.
 */

import { useEffect, useLayoutEffect, useState } from 'react';
import Image from 'next/image';
import clsx from 'clsx';
import { FoldText } from '@/components/primitives/FoldText';
import { HERO_ENTER_ATTR, HERO_ENTRANCE_MS } from '@/lib/heroSeason';
import { HERO_FOLD, HERO_LINES, HERO_SEARCH, HERO_TAIL, HOME_H1, SHOW_HERO_PAGER } from './homeContent';
import Snowfall from './Snowfall';
import s from './HomeHero.module.css';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The entrance's phase: 'wait' (the server, and while a loader covers the
 * page), 'play', then 'done'. The page's inline script (HERO_THEME_SCRIPT) sets
 * html[data-k-hero-enter] to 'wait' and to 'play' when the loader lifts; after
 * a client-side navigation there is no script, so the hero plays on mount.
 * When it is done the attribute goes, so the pieces' own transforms (the
 * button's press) apply again.
 */
export function useHeroEntrance() {
  const [phase, setPhase] = useState('wait');
  useIsoLayoutEffect(() => {
    const d = document.documentElement;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      d.removeAttribute(HERO_ENTER_ATTR);
      setPhase('done');
      return undefined;
    }
    let timer = 0;
    let mo = null;
    const playing = () => {
      setPhase('play');
      timer = setTimeout(() => { d.removeAttribute(HERO_ENTER_ATTR); setPhase('done'); }, HERO_ENTRANCE_MS);
    };
    const now = d.getAttribute(HERO_ENTER_ATTR);
    if (now === 'wait') {
      mo = new MutationObserver(() => {
        if (d.getAttribute(HERO_ENTER_ATTR) !== 'wait') { mo.disconnect(); playing(); }
      });
      mo.observe(d, { attributes: true, attributeFilter: [HERO_ENTER_ATTR] });
    } else {
      if (!now) d.setAttribute(HERO_ENTER_ATTR, 'play');
      playing();
    }
    // A 'wait' stays for the page script to end (a dev double mount must not cut it short).
    return () => {
      mo?.disconnect();
      clearTimeout(timer);
      if (d.getAttribute(HERO_ENTER_ATTR) === 'play') d.removeAttribute(HERO_ENTER_ATTR);
    };
  }, []);
  return phase;
}

/** The Christmas layer: a dusk tint, a few soft stars, snowy hills (no window lights: user, 19 Dec). Drawn always, shown by CSS in season. */
function Festive() {
  return (
    <div className={s.festive} aria-hidden="true">
      <div className={s.dusk} />
      <div className={s.stars} />
      <svg className={s.hills} viewBox="0 0 400 120" preserveAspectRatio="none">
        <defs>
          <linearGradient id="k-hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={s.farTop} />
            <stop offset="1" className={s.farFoot} />
          </linearGradient>
          <linearGradient id="k-hill-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className={s.nearTop} />
            <stop offset="1" className={s.nearFoot} />
          </linearGradient>
        </defs>
        <path d="M0 64C48 40 92 36 140 52s92 22 140 4 86-26 120-16v80H0Z" fill="url(#k-hill-far)" />
        <path d="M0 88c52-22 106-26 160-12s104 18 150 2 66-14 90-8v50H0Z" fill="url(#k-hill-near)" />
      </svg>
    </div>
  );
}

/**
 * Christmas only: Santa's sleigh and two reindeer fly across the top of the
 * sky now and then, over the photo and under the words, the button and the
 * snow. One picture moved by CSS (.santa carries it across, .santaBob is the
 * rise, bob and tilt), so no Lottie player is loaded. Hidden under reduced motion.
 */
function SantaFlight() {
  return (
    <div className={s.santa} aria-hidden="true">
      {/* A plain img at low priority: decorative, and parked off-screen until it
          flies, so lazy loading could hold it back. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={s.santaBob} src="/design/home4/santa-sleigh.webp" alt="" width={600} height={247} decoding="async" fetchPriority="low" />
    </div>
  );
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
export default function HomeHero({ onConsult, onSearch, quick = [], onQuick, snow = false }) {
  const phase = useHeroEntrance();
  const [on, setOn] = useState(0);
  return (
    <section className={s.hero} aria-labelledby="home-h1">
      <div className={s.card}>
        {/* The sky: the entrance scales it (.sky), the drift sways it (.drift). */}
        <div className={s.sky} aria-hidden="true">
          <div className={s.drift}>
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
          </div>
          <div className={s.clouds} />
        </div>
        <Festive />
        {/* Christmas: the snow falls only here, inside the sky card. */}
        {snow && <Snowfall />}
        <SantaFlight />
        {/* First in the markup, as the page's one h1; phones and tablets draw it along the card's foot. */}
        <h1 className={s.h1} id="home-h1">{HOME_H1}</h1>
        <div className={s.copy}>
          <div className={s.body}>
            <p className={s.headline}>
              {/* Each line rises out of its own mask in the entrance. The phrase
                  on show is read out once, as text; its letters are not. */}
              <span className={s.mask}>
                <span className={clsx(s.rise, s.lineCell)}>
                  <FoldText
                    phrases={HERO_LINES}
                    className={s.phrase}
                    paused={phase !== 'done'}
                    onPhrase={setOn}
                    visualProps={{ 'data-hero-line': 'on' }}
                    {...HERO_FOLD}
                  />
                </span>
              </span>
              {' '}
              <span className={s.mask}>
                <span className={clsx(s.rise, s.tail)}>{HERO_TAIL}</span>
              </span>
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
      {SHOW_HERO_PAGER && (
        <div className={s.pager} aria-hidden="true">
          {HERO_LINES.map((line, n) => <i key={line} className={clsx(s.dot, n === on && s.isOn)}><b className={s.dotBar} /></i>)}
        </div>
      )}
    </section>
  );
}
