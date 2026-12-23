'use client';

/**
 * TherapistCard (composites, story 3.1; was components/home2/TherapistCard2): the
 * therapist card Home and /lp draw, and the listing will (E04). Koott 2.0, Figma
 * "Home (WIP)" 7858:79927, card 8043:32090; every size is the Figma one at 402 px:
 * 362 wide with 6 of padding.
 *
 *   <TherapistCard
 *     therapist={{ id, name, role, photo, voice, years, price, languages, tags }}
 *     nextAt={iso | null} slotsOnDay={n | null}       // lib/therapistOrder's order
 *     profileHref="/service-page/…" bookHref="/book/…"
 *     hint={false}                                     // the "Tap to listen" hint (first card)
 *     className="…"                                    // a page's own placement (grid cell)
 *   />
 *
 * What it does: the voice note (VoiceRing + useIntroAudio; no clip of its own plays
 * VOICE_PLACEHOLDER), the "Tap to listen" hint remembered as dismissed under HINT_KEY,
 * the concern-pill marquee (paused off screen, under a hovering mouse and with
 * reduced motion), "Next available" from the visitor's clock after hydration
 * (AvailabilityLine), and its links to the profile and booking. The labels stay
 * "View Profile" and "Book now" (EX-4's "Book a session" / "View profile" is held,
 * story 3.1 Status). Styled by TherapistCard.module.css.
 *
 * Story 3.15 (Figma 10255:22017): with more than one language the Language tile
 * is a button that opens a tooltip with the full list and a close button; it
 * closes on close, a tap outside and Esc (focus back on the tile). The marquee
 * and the Book now sheen run on 1.6's loop tokens (marqueeSpeed, .km-loop-sheen
 * on --km-dur-sheen) at Figma's timings.
 *
 * D2.2 (H4, 18 Dec; Figma 10647:11429 within the hour, 10647:11647 later): the
 * role line is a fade with a slanted left edge (role-edge.svg), not a pill; the
 * play icon is Figma's play.svg; "+1" on the Language tile is full size in
 * neutral-400; Book now has Figma's white-40% edge and a 42 px soft band of light.
 * The role line still shows `role` (the designation; lib/therapistCards).
 *
 * D11.5 (Figma 10707:11576): the line under the name shows the therapist's
 * card tags (card_tags, 1–3; the designation when they have none). With more
 * than one they take turns, as koott-therapist-cards.vercel.app does: the next
 * rises in from below out of a slight blur while the last one leaves upward,
 * one every TAG_EVERY_MS, the first turn after TAG_FIRST_MS plus this card's own
 * offset (`tagOffset`, a page passes the card's place in the list), so cards
 * don't turn together. Paused off screen and in a hidden tab; one tag, or
 * reduced motion, stays still. The marquee's pills are the page's (Home and the
 * listing write the Concerns labels in, lib/therapistCards withConcernTags).
 */

import { openWithMorph } from '@/lib/photoMorph';
import { createPortal, flushSync } from 'react-dom';
import ProfileSkeleton from '@/components/features/profile/ProfileSkeleton';
import { useEffect, useId, useRef, useState } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { preload } from 'react-dom';
import clsx from 'clsx';
import { VoiceRing, useIntroAudio } from '../VoiceRing';
import { AvailabilityLine } from '../AvailabilityLine';
import { NOT_TAKING, isBookable } from '@/lib/notBookable';
import { marqueeSpeed } from '@/lib/motion';
import { marqueeCanSleep, notifyScreen, onScreenChange } from './marquee';
import styles from './TherapistCard.module.css';

/** The tag line's timing (D11.5): first turn, then one turn every TAG_EVERY_MS. */
export const TAG_FIRST_MS = 2400;
export const TAG_EVERY_MS = 3000;
/** How far apart neighbouring cards turn: a card's offset is (tagOffset % 4) steps of this. */
export const TAG_STAGGER_MS = 700;

/** The card's tag line: its card tags, else the designation (lib/therapistCards). */
export const roleTagsOf = (t) => (Array.isArray(t?.cardTags) && t.cardTags.length ? t.cardTags : [t?.role].filter(Boolean));

/** Koott has no recorded introductions yet: every card plays this short clip. */
/** "View Profile" and its chevron; while the profile is still on its way (the
    tap beat the prefetch), the chevron turns into a small spinner. */
function ProfileLinkInner() {
  const { pending } = useLinkStatus();
  return (
    <>
      View Profile
      <span className={styles.profileIcon} data-pending={pending || undefined} aria-hidden="true">
        <img src="/design/card2/chevron.svg" alt="" width={16} height={16} />
        <i className={styles.profileSpin} />
      </span>
    </>
  );
}

export const VOICE_PLACEHOLDER = '/audio/voice-placeholder.m4a';
/** Set once the visitor has played a voice note or closed the "tap to listen" hint;
    after that the hint never comes back in this browser. */
export const HINT_KEY = 'koott_listen_hint_dismissed';
/** Marquee speed for the concern pills, px per second: 1.6's --km-marquee-speed (lib/motion). */
const MARQUEE_PX_S = marqueeSpeed;

/* One observer for every card: a card off screen gets data-off, which pauses its
   looping animations (sheen, bolt glint, marquee, halo) in CSS and the marquee's
   frame loop (it reads the attribute). Thirty-odd cards each
   running loops nobody can see was costing frames while scrolling. Written straight to
   the element, so it never re-renders the card. */
let offscreenIO = null;
const watchOnScreen = (el) => {
  if (!el || typeof IntersectionObserver === 'undefined') return () => {};
  if (!offscreenIO) {
    offscreenIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        e.target.toggleAttribute('data-off', !e.isIntersecting);
        notifyScreen(e.target, e.isIntersecting); // wakes the marquee's frame loop (D7b)
      });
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
 * while the card is off screen or under a hovering mouse; with reduced motion the
 * row never drifts at all (it starts still at its left edge and still drags).
 */
const AUTO_SPEED = -MARQUEE_PX_S;
/**
 * The Language tile. One language: a plain tile. More: a button ("Malayalam +1")
 * that opens the full list above it (Figma 10255:22017).
 */
function LanguageTile({ langs }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef(null);
  const tile = useRef(null);
  const id = useId();
  const first = langs[0] || 'Malayalam';
  const more = langs.length - 1;

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (wrap.current && !wrap.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      tile.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const value = (
    <>
      <span className={styles.statL}>Language</span>
      {/* A space for the accessible text only (flex drops it): "Language Malayalam +1". */}
      {' '}
      <span className={styles.statV}>
        {/* The language gives way (…) before "+N" does, on a card narrower than Figma's 362. */}
        <span className={styles.statFirst}>{first}</span>
        {more > 0 && <small>+{more}</small>}
      </span>
    </>
  );
  if (more < 1) return <div className={styles.stat}>{value}</div>;
  return (
    <div className={styles.langWrap} ref={wrap}>
      <button
        type="button"
        ref={tile}
        className={clsx(styles.stat, styles.langTile)}
        aria-expanded={open}
        aria-controls={id}
        // Starts with the words on the tile (WCAG 2.5.3, axe label-content-name-mismatch).
        aria-label={`Language: ${first} +${more}, show all ${more + 1} languages`}
        onClick={() => setOpen((o) => !o)}
      >
        {value}
      </button>
      {open && (
        <div className={styles.langTip} id={id} role="dialog" aria-label="Languages" data-lang-tooltip="">
          <span className={styles.langIcon} aria-hidden="true">
            <img src="/design/card2/translate.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
          </span>
          <p className={styles.langList}>{langs.join(', ')}</p>
          <button
            type="button"
            className={styles.langClose}
            aria-label="Close the language list"
            onClick={() => { setOpen(false); tile.current?.focus(); }}
          >
            <img src="/design/card2/tooltip-close.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
          </button>
          <img className={styles.langPointer} src="/design/card2/tooltip-pointer.svg" alt="" width={24} height={9} style={{ width: 24, height: 9 }} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

/** One tag as Figma draws it (10707:11576): the slanted edge, then the words on a fade. */
function RoleTag({ text, className, hidden = false }) {
  return (
    <span className={clsx(styles.role, className)} aria-hidden={hidden || undefined}>
      <img className={styles.roleEdge} src="/design/card2/role-edge.svg" alt="" width={4.38} height={24} style={{ width: 4.38, height: 24 }} aria-hidden="true" />
      <span className={styles.roleText}>{text}</span>
    </span>
  );
}

/**
 * The tag line (D11.5). One tag: still. More: they take turns in a 24 px window,
 * the leaving one and the arriving one drawn together for the turn. `step`
 * counts turns; the tag shown is tags[step % n]. Keyed by its tags, so new tags start over.
 */
function RoleTags({ tags, offset = 0, cardRef }) {
  const [step, setStep] = useState(0);
  const many = tags.length > 1;
  useEffect(() => {
    if (!many || typeof window === 'undefined') return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let every = 0;
    // Off screen (the card's data-off) or in a hidden tab, the turn waits.
    const turn = () => {
      if (document.hidden || cardRef.current?.hasAttribute('data-off')) return;
      setStep((n) => n + 1);
    };
    const first = window.setTimeout(() => {
      turn();
      every = window.setInterval(turn, TAG_EVERY_MS);
    }, TAG_FIRST_MS + (Math.abs(Number(offset) || 0) % 4) * TAG_STAGGER_MS);
    return () => { window.clearTimeout(first); window.clearInterval(every); };
  }, [many, offset, cardRef]);

  if (!tags.length) return null;
  if (!many) return <RoleTag text={tags[0]} />;
  const shown = step === 0 ? [0] : [step - 1, step];
  return (
    <span className={styles.roleWindow}>
      {/* Read once, whole; the turning copies are only drawn. */}
      <span className={styles.srOnly}>{tags.join(', ')}</span>
      {shown.map((n) => {
        let state = null;
        if (step > 0) state = n === step ? styles.isEntering : styles.isLeaving;
        return <RoleTag key={n} text={tags[n % tags.length]} className={state} hidden />;
      })}
    </span>
  );
}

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
  const setWidth = useRef(0); // one set's width, measured on resize, never per frame (D7b)
  const wake = useRef(() => {});
  const key = tags.join('|');

  useEffect(() => {
    const el = box.current;
    const one = set.current;
    if (!el || !one || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      setWidth.current = one.offsetWidth;
      setRun(one.getBoundingClientRect().width > el.clientWidth + 1);
    };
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
    // Reduced motion: the row never drifts on its own, not even the ease-out from the
    // start speed; it rests at its left edge (as Figma draws it) and still drags.
    if (reduce) velocity.current = 0;
    const card = box.current?.closest('[data-therapist-card]');
    /* D7b (MO2 gap 20): the loop runs only while the row moves. It sleeps off
       screen and once the row rests (reduced motion, a hovering mouse), and wake()
       starts it again (a drag, a wheel, the mouse leaving, back on screen). */
    let raf = 0;
    let last = 0;
    const tick = (time) => {
      raf = 0;
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      if (card && card.hasAttribute('data-off')) return;
      const width = setWidth.current;
      const still = reduce || hovering.current;
      if (!holding.current && time > wheelUntil.current) {
        const drift = still ? 0 : AUTO_SPEED;
        velocity.current += (drift - velocity.current) * (1 - Math.exp(-dt * 1.6));
        offset.current += velocity.current * dt;
      }
      if (width) {
        // Kept in (-width, 0]: a row that never moved stays at 0, its left edge.
        const wrapped = ((offset.current % width) + width) % width;
        offset.current = wrapped > 0 ? wrapped - width : 0;
        if (track.current) track.current.style.transform = `translate3d(${offset.current.toFixed(2)}px,0,0)`;
      }
      if (marqueeCanSleep({ holding: holding.current, now: time, wheelUntil: wheelUntil.current, still, velocity: velocity.current })) {
        velocity.current = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    wake.current = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    wake.current();
    const stopWatching = onScreenChange(card, (on) => { if (on) wake.current(); });

    const el = box.current;
    const onWheel = (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      offset.current -= e.deltaX;
      velocity.current = 0;
      wheelUntil.current = performance.now() + 350;
      wake.current();
    };
    el?.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      wake.current = () => {};
      stopWatching();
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
      wake.current();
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
      wake.current();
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
    wake.current(); // the fling, then the ease back into the drift
  };

  // role listitem: the row is a list (axe aria-required-children); the copy the marquee
  // repeats is aria-hidden, so it adds none.
  const pills = tags.map((tag) => <span className={styles.tag} key={tag} role="listitem">{tag}</span>);
  return (
    <div
      className={clsx(styles.tagsRow, run && styles.isMarquee, dragging && styles.isDragging)}
      data-marquee=""
      ref={box}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') hovering.current = true; }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') { hovering.current = false; wake.current(); } }}
      role="list"
      aria-label={`Concerns: ${tags.join(', ')}`}
    >
      <div className={styles.tagsTrack} ref={track}>
        <span className={styles.tagsSet} ref={set}>{pills}</span>
        {run && <span className={styles.tagsSet} aria-hidden="true">{pills}</span>}
      </div>
    </div>
  );
}

/** The local photos (/therapists/<slug>.webp) each have a background-free copy in
    /therapists/cutout/, which the card shows inside its quiet grey circle. */
const cutoutOf = (src) => (/^\/therapists\/[^/]+\.webp$/.test(src) ? src.replace('/therapists/', '/therapists/cutout/') : src);

export function TherapistCard({
  therapist: t, nextAt = null, slotsOnDay = null, profileHref, bookHref, hint = false, className, style, tagOffset = 0,
}) {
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
  const langs = t.languages || [];
  // Shown but taking no bookings (story 2.4): no price, no next time, no Book now.
  const bookable = isBookable(t);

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

  /* Opening a profile without a wait (user, 19 Dec): the Link prefetches the whole
     profile as soon as the card is on screen (prefetch={true}), and the photo the
     profile shows is fetched quietly too, so the tap lands on a page that is ready
     and the photo can fly across at once (lib/photoMorph). `opening` holds the
     card's pressed look from the tap until the page changes. */
  const [opening, setOpening] = useState(false);
  useEffect(() => { if (t.photo) preload(t.photo, { as: 'image', fetchPriority: 'low' }); }, [t.photo]);
  // Never stays pressed: a cancelled or new-tab open lets go after a moment.
  useEffect(() => {
    if (!opening) return undefined;
    const id = window.setTimeout(() => setOpening(false), 8000);
    return () => window.clearTimeout(id);
  }, [opening]);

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

  /* Koott new branding, card 10095:8335: a round portrait in a soft ring with the voice
     note's play button sitting on its lower edge, name and role beside it, the concern
     pills sliding under a fade into "View Profile", the three stat tiles, and a lime
     Book now with a slow sheen across it. */
  return (
    <article className={clsx(styles.card, playing && styles.isPlaying, opening && styles.isOpening, className)} style={style} ref={cardRef} data-therapist-card="">
      {/* The profile's skeleton, over the list from the tap until the page arrives. */}
      {opening && typeof document !== 'undefined' && createPortal(
        <div className={styles.openingSheet} aria-hidden="true"><ProfileSkeleton /></div>,
        document.body,
      )}
      <div className={styles.head}>
        <div className={styles.avatar}>
          <span className={styles.photo}>
            <VoiceRing playing={playing} getProgress={intro.getProgress} readVoice={intro.readVoice} portraitRef={portraitRef} />
            {/* Frame and photo swell together with the voice. */}
            <span className={styles.portrait} ref={portraitRef}>
              <img className={styles.ring} src="/design/card2/ring.svg" alt="" width={92} height={92} aria-hidden="true" />
              {t.photo
                ? <img className={styles.face} src={cutoutOf(t.photo)} alt="" width={80} height={80} loading="lazy" onError={(e) => { if (e.currentTarget.src.includes('/cutout/')) e.currentTarget.src = t.photo; }} />
                : <span className={styles.photoFallback} aria-hidden="true">{(t.name || '?').charAt(0)}</span>}
            </span>
          </span>
          <button
            type="button"
            ref={playRef}
            className={styles.play}
            onClick={toggleVoice}
            aria-pressed={playing}
            aria-label={playing ? `Pause ${t.name}'s introduction` : `Play ${t.name}'s introduction`}
          >
            {hintState !== 'off' && <span className={clsx(styles.halo, hintState === 'fading' && styles.isFading)} aria-hidden="true" />}
            <span className={clsx(styles.icon, styles.iconPlay)} aria-hidden="true">
              <img src="/design/card2/play.svg" alt="" width={18} height={18} />
            </span>
            <span className={clsx(styles.icon, styles.iconPause)} aria-hidden="true">
              <img src="/design/card2/pause.svg" alt="" width={18} height={18} />
            </span>
          </button>
          {hintState !== 'off' && (
            <span className={clsx(styles.hint, hintState === 'fading' && styles.isFading)}>
              <span aria-hidden="true">Tap to listen</span>
              <button type="button" className={styles.hintX} onClick={dismissHint} aria-label="Dismiss the listen hint">
                <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            </span>
          )}
        </div>
        <div className={styles.who}>
          <span className={styles.name}>{t.name}</span>
          {/* Figma 10647:11429 / 10707:11576: no pill, a grey-to-white fade with a slanted
              edge on its left; several card tags take turns (D11.5). */}
          <RoleTags key={roleTagsOf(t).join('|')} tags={roleTagsOf(t)} offset={tagOffset} cardRef={cardRef} />
        </div>
      </div>

      <div className={styles.body}>
        <div className={styles.row}>
          <div className={styles.tags}>
            <ConcernMarquee tags={t.tags} />
          </div>
          {/* D11.10: presses in (km-press). The skeleton is prefetched when the card
              is on screen (the default); a hover, touch or focus fetches the whole
              profile too, so the tap lands on the page itself. */}
          <Link className={clsx(styles.profile, 'km-press')} href={profileHref}
            prefetch
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              openWithMorph(portraitRef.current, () => flushSync(() => setOpening(true)));
            }}>
            <ProfileLinkInner />
          </Link>
        </div>
        <i className={styles.rule} aria-hidden="true" />
        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statL}>Experience</span>
            <span className={styles.statV}>{t.years ? `${t.years}+ yrs` : '—'}</span>
          </div>
          <LanguageTile langs={langs} />
          {bookable && (
            <div className={styles.stat}>
              <span className={styles.statL}>Per session</span>
              <span className={styles.statV}>{t.price ? `₹${t.price.toLocaleString('en-IN')}` : '—'}</span>
            </div>
          )}
        </div>
      </div>

      <i className={clsx(styles.rule, styles.isLow)} aria-hidden="true" />

      <div className={styles.avail}>
        {bookable ? (
          <>
            <AvailabilityLine nextAt={nextAt} slotsOnDay={slotsOnDay} />
            <Link className={styles.book} href={bookHref}>
              Book now
              {/* The band of light (1.6's .km-loop-sheen on --km-dur-sheen; still with reduced motion). */}
              <span className={clsx(styles.sheen, 'km-loop-sheen')} aria-hidden="true" />
            </Link>
          </>
        ) : <span className={styles.notTaking}>{NOT_TAKING}</span>}
      </div>
    </article>
  );
}

export default TherapistCard;
