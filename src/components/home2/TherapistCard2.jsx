'use client';

/**
 * Therapist card — Koott 2.0 (Figma "Home (WIP)" 7858:79927, card 8043:32090).
 *
 * Every size here is the Figma one at 402 px: the card is 362 wide with 6 of padding,
 * a tinted panel on top (the tint follows the therapist's kind) and the stats, next
 * free time and Book now below it.
 *
 * Availability comes from /api/public/psychologists/order, which answers with the next
 * free start and how many free starts are left on that day, so the card needs no
 * request of its own:
 *   within an hour   ⚡ Immediate Availability · "Within 16 min"
 *   later            "Next available" · "Today, 8:25 PM" · "+2 slots"
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { whenLabel } from '@/lib/nextAvailable';
import { useHydrated } from '@/lib/useHydrated';
import VoiceRing from './VoiceRing';
import { useIntroAudio } from './introAudio';

/** Koott has no recorded introductions yet: every card plays this short clip. */
export const VOICE_PLACEHOLDER = '/audio/voice-placeholder.m4a';
/** Set once the visitor has played a voice note or closed the "tap to listen" hint;
    after that the hint never comes back in this browser. */
export const HINT_KEY = 'koott_listen_hint_dismissed';
/** Marquee speed for the concern pills, px per second. */
const MARQUEE_PX_S = 28;

/* One observer for every card: a card off screen gets data-off, which pauses its
   looping animations (sheen, bolt glint, marquee, halo) in CSS. Thirty-odd cards each
   running loops nobody can see was costing frames while scrolling. Written straight to
   the element, so it never re-renders the card. */
let offscreenIO = null;
const watchOnScreen = (el) => {
  if (!el || typeof IntersectionObserver === 'undefined') return () => {};
  if (!offscreenIO) {
    offscreenIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.toggleAttribute('data-off', !e.isIntersecting));
    }, { rootMargin: '120px 0px' });
  }
  el.setAttribute('data-off', '');
  offscreenIO.observe(el);
  return () => offscreenIO?.unobserve(el);
};

const hintDismissed = () => {
  try { return localStorage.getItem(HINT_KEY) === '1'; } catch (_) { return false; }
};
const rememberHintDismissed = () => {
  try { localStorage.setItem(HINT_KEY, '1'); } catch (_) { /* private mode: shows again next visit */ }
};

/**
 * The concern pills, as the prototype's ConcernTicker. When they don't fit they drift
 * left on their own; a finger (or a horizontal wheel/trackpad) can drag them either
 * way and fling them, and the momentum then eases back into the drift. Two identical
 * sets wrap by exactly one set width, so the loop never shows a seam. Nothing runs
 * while the card is off screen, under a hovering mouse, or with reduced motion (the
 * row still drags).
 */
const AUTO_SPEED = -MARQUEE_PX_S;
function ConcernMarquee({ tags }) {
  const box = useRef(null);
  const track = useRef(null);
  const set = useRef(null);
  const [run, setRun] = useState(false);
  const [dragging, setDragging] = useState(false);
  const offset = useRef(0);
  const velocity = useRef(AUTO_SPEED);
  const holding = useRef(false);
  const hovering = useRef(false);
  const pointer = useRef({ x: 0, y: 0, time: 0, velocity: 0, id: -1, axis: null });
  const wheelUntil = useRef(0);
  const key = tags.join('|');

  useEffect(() => {
    const el = box.current;
    const one = set.current;
    if (!el || !one || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => setRun(one.getBoundingClientRect().width > el.clientWidth + 1);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(one);
    measure();
    return () => ro.disconnect();
  }, [key]);

  useEffect(() => {
    if (!run) {
      offset.current = 0;
      if (track.current) track.current.style.transform = '';
      return undefined;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const card = box.current?.closest('.tc2');
    let raf = 0;
    let last = performance.now();
    const tick = (time) => {
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      raf = requestAnimationFrame(tick);
      if (card && card.hasAttribute('data-off')) return;
      const width = set.current?.offsetWidth ?? 0;
      if (!holding.current && time > wheelUntil.current) {
        const drift = reduce || hovering.current ? 0 : AUTO_SPEED;
        velocity.current += (drift - velocity.current) * (1 - Math.exp(-dt * 1.6));
        offset.current += velocity.current * dt;
      }
      if (width) {
        offset.current = (((offset.current % width) + width) % width) - width;
        if (track.current) track.current.style.transform = `translate3d(${offset.current.toFixed(2)}px,0,0)`;
      }
    };
    raf = requestAnimationFrame(tick);

    const el = box.current;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      offset.current -= e.deltaX;
      velocity.current = 0;
      wheelUntil.current = performance.now() + 350;
    };
    el?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      el?.removeEventListener('wheel', onWheel);
    };
  }, [run]);

  const onPointerDown = (e) => {
    if (!run || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointer.current = { x: e.clientX, y: e.clientY, time: performance.now(), velocity: 0, id: e.pointerId, axis: null };
    if (e.pointerType === 'mouse') {
      holding.current = true;
      velocity.current = 0;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
      setDragging(true);
    }
  };

  const onPointerMove = (e) => {
    const p = pointer.current;
    if (!run || e.pointerId !== p.id) return;
    /* On touch, wait to see which way the finger goes: across takes the row, down
       leaves the page to scroll (touch-action: pan-y hands vertical to the browser). */
    if (!holding.current) {
      if (p.axis) return;
      const dx = Math.abs(e.clientX - p.x);
      const dy = Math.abs(e.clientY - p.y);
      if (dx < 4 && dy < 4) return;
      p.axis = dx > dy ? 'x' : 'y';
      if (p.axis !== 'x') return;
      holding.current = true;
      velocity.current = 0;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
      setDragging(true);
    }
    const now = performance.now();
    const dx = e.clientX - p.x;
    const dt = Math.max((now - p.time) / 1000, 0.001);
    offset.current += dx;
    p.velocity = p.velocity * 0.6 + (dx / dt) * 0.4;
    p.x = e.clientX;
    p.time = now;
  };

  const onPointerUp = (e) => {
    if (e.pointerId === pointer.current.id) pointer.current.id = -1;
    if (!holding.current) return;
    holding.current = false;
    const idle = performance.now() - pointer.current.time;
    const fling = idle > 90 ? 0 : pointer.current.velocity; // a thumb that stopped shouldn't fling
    velocity.current = Math.max(-1800, Math.min(1800, fling));
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setDragging(false);
  };

  const pills = tags.map((tag) => <span className="tc2-tag" key={tag}>{tag}</span>);
  return (
    <div
      className={`tc2-tags-row${run ? ' is-marquee' : ''}${dragging ? ' is-dragging' : ''}`}
      ref={box}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') hovering.current = true; }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') hovering.current = false; }}
      role="list"
      aria-label={`Concerns: ${tags.join(', ')}`}
    >
      <div className="tc2-tags-track" ref={track}>
        <span className="tc2-tags-set" ref={set}>{pills}</span>
        {run && <span className="tc2-tags-set" aria-hidden="true">{pills}</span>}
      </div>
    </div>
  );
}

/** The local photos (/therapists/<slug>.webp) each have a background-free copy in
    /therapists/cutout/, which the card shows inside its quiet grey circle. */
const cutoutOf = (src) => (/^\/therapists\/[^/]+\.webp$/.test(src) ? src.replace('/therapists/', '/therapists/cutout/') : src);

/** "Within 16 min" while the next start is inside the hour; the card calls that immediate. */
const IMMEDIATE_MINUTES = 60;
const minutesTo = (iso) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  return Number.isNaN(ms) ? null : Math.round(ms / 60000);
};

export default function TherapistCard2({ t, nextAt, slotsOnDay, profileHref, bookHref, hint = false }) {
  const [playing, setPlaying] = useState(false);
  // off → on → fading → off. Starts off so the server and first paint agree; it comes
  // up once the splash has gone, unless this browser has already dismissed it.
  const [hintState, setHintState] = useState('off');
  const cardRef = useRef(null);
  useEffect(() => watchOnScreen(cardRef.current), []);
  const playRef = useRef(null);
  const portraitRef = useRef(null);
  const voice = t.voice || VOICE_PLACEHOLDER;
  const intro = useIntroAudio(voice, () => setPlaying(false));
  /* "in 16 min" and "Today, 4:00 PM" come from the visitor's clock and zone, so they
     are only read once hydrated (lib/useHydrated): the server's clock and zone differ
     from the browser's, and different text would not hydrate. Until then the tile
     says "Next available" over a blank value of the same height. */
  const hydrated = useHydrated();
  const mins = hydrated ? minutesTo(nextAt) : null;
  const immediate = mins != null && mins >= 0 && mins <= IMMEDIATE_MINUTES;
  const extra = Number(slotsOnDay) > 1 ? Number(slotsOnDay) - 1 : 0;
  const langs = t.languages || [];

  /* The hint shows once per browser and stays until the visitor plays a voice note or
     closes it with ✕. It waits for the preloader to lift (body.loaded, or
     html.splash-done on later pages) so its entrance is actually seen. */
  useEffect(() => {
    if (!hint || hintDismissed()) return undefined;
    let mo = null;
    const splashGone = () => document.body.classList.contains('loaded')
      || document.documentElement.classList.contains('splash-done');
    if (splashGone()) setHintState('on');
    else {
      mo = new MutationObserver(() => { if (splashGone()) { mo.disconnect(); mo = null; setHintState('on'); } });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    return () => mo?.disconnect();
  }, [hint]);

  const dismissHint = () => {
    rememberHintDismissed();
    setHintState((h) => (h === 'on' ? 'fading' : h));
  };

  /* Unmount once the 0.6 s fade is over, even where transitionend never comes
     (background tabs, reduced motion). */
  useEffect(() => {
    if (hintState !== 'fading') return undefined;
    const id = window.setTimeout(() => setHintState('off'), 700);
    return () => window.clearTimeout(id);
  }, [hintState]);

  const toggleVoice = () => {
    if (hintState === 'on') dismissHint();
    if (playing) {
      intro.pause();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    intro.play().then((ok) => { if (!ok) setPlaying(false); });
  };

  const avail = immediate
    ? { label: 'Next available in', value: mins <= 1 ? 'Under a minute' : `${mins} min`, bolt: true }
    : { label: 'Next available', value: nextAt && !hydrated ? '\u00a0' : whenLabel(nextAt) || 'Ask for a time', bolt: false };

  /* Koott new branding, card 10095:8335: a round portrait in a soft ring with the voice
     note's play button sitting on its lower edge, name and role beside it, the concern
     pills sliding under a fade into "View Profile", the three stat tiles, and a lime
     Book now with a slow sheen across it. */
  return (
    <article className={`tc2${playing ? ' is-playing' : ''}`} ref={cardRef}>
      <div className="tc2-head">
        <div className="tc2-avatar">
          <span className="tc2-photo">
            <VoiceRing playing={playing} getProgress={intro.getProgress} readVoice={intro.readVoice} portraitRef={portraitRef} />
            {/* Frame and photo swell together with the voice. */}
            <span className="tc2-portrait" ref={portraitRef}>
              <img className="tc2-ring" src="/design/card2/ring.svg" alt="" width={92} height={92} aria-hidden="true" />
              {t.photo
                ? <img className="tc2-face" src={cutoutOf(t.photo)} alt="" width={80} height={80} loading="lazy" onError={(e) => { if (e.currentTarget.src.includes('/cutout/')) e.currentTarget.src = t.photo; }} />
                : <span className="tc2-photo-fallback" aria-hidden="true">{(t.name || '?').charAt(0)}</span>}
            </span>
          </span>
          <button
            type="button"
            ref={playRef}
            className={`tc2-play${playing ? ' is-playing' : ''}`}
            onClick={toggleVoice}
            aria-pressed={playing}
            aria-label={playing ? `Pause ${t.name}'s introduction` : `Play ${t.name}'s introduction`}
          >
            {hintState !== 'off' && <span className={`tc2-halo${hintState === 'fading' ? ' is-fading' : ''}`} aria-hidden="true" />}
            <span className="tc2-icon tc2-icon--play" aria-hidden="true">
              <img src="/design/card2/play-voice.svg" alt="" width={18} height={18} />
            </span>
            <span className="tc2-icon tc2-icon--pause" aria-hidden="true">
              <img src="/design/card2/pause.svg" alt="" width={18} height={18} />
            </span>
          </button>
          {hintState !== 'off' && (
            <span className={`tc2-hint${hintState === 'fading' ? ' is-fading' : ''}`}>
              <span aria-hidden="true">Tap to listen</span>
              <button type="button" className="tc2-hint-x" onClick={dismissHint} aria-label="Dismiss the listen hint">
                <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            </span>
          )}
        </div>
        <div className="tc2-who">
          <span className="tc2-name">{t.name}</span>
          {t.role && <span className="tc2-role">{t.role}</span>}
        </div>
      </div>

      <div className="tc2-body">
        <div className="tc2-row">
          <div className="tc2-tags">
            <ConcernMarquee tags={t.tags} />
          </div>
          <Link className="tc2-profile" href={profileHref}>
            View Profile
            <img src="/design/card2/chevron.svg" alt="" width={16} height={16} />
          </Link>
        </div>
        <i className="tc2-rule" aria-hidden="true" />
        <div className="tc2-stats">
          <div className="tc2-stat">
            <span className="tc2-stat-l">Experience</span>
            <span className="tc2-stat-v">{t.years ? `${t.years}+ yrs` : '—'}</span>
          </div>
          <div className="tc2-stat">
            <span className="tc2-stat-l">Language</span>
            <span className="tc2-stat-v">
              {langs[0] || 'Malayalam'}
              {langs.length > 1 && <small>+{langs.length - 1}</small>}
            </span>
          </div>
          <div className="tc2-stat">
            <span className="tc2-stat-l">Per session</span>
            <span className="tc2-stat-v">{t.price ? `₹${t.price.toLocaleString('en-IN')}` : '—'}</span>
          </div>
        </div>
      </div>

      <i className="tc2-rule is-low" aria-hidden="true" />

      <div className="tc2-avail">
        <div className="tc2-avail-l">
          <span className="tc2-avail-label">{avail.label}</span>
          <span className="tc2-avail-row">
            {avail.bolt && (
              <span className="tc2-bolt" aria-hidden="true">
                <img src="/design/card2/flash.svg" alt="" width={14} height={14} />
              </span>
            )}
            <span className="tc2-avail-v">{avail.value}</span>
            {!immediate && extra > 0 && (
              <span className="tc2-slots">+{extra} slot{extra === 1 ? '' : 's'}</span>
            )}
          </span>
        </div>
        <Link className="tc2-book" href={bookHref}>Book now</Link>
      </div>
    </article>
  );
}
