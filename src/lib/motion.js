/**
 * Koott motion system, JS side. The same curves and durations as
 * src/app/motion.css, for motion/react, the Web Animations API and inline
 * styles. Change both files together. Rules: koott-f/MOTION.md.
 * No 'use client' here: the constants work anywhere; the hook only in client components.
 */

import { useEffect, useRef, useState } from 'react';

/* ── Curves ─────────────────────────────────────────────────────────────── */

/** Cubic-bezier control points, for motion/react `ease`. */
export const ease = {
  out: [0.23, 1, 0.32, 1], // enter, exit, press: the default
  inOut: [0.77, 0, 0.175, 1], // something moving across the screen
  drawer: [0.32, 0.72, 0, 1], // sheets and drawers
  curtain: [0.76, 0, 0.18, 1], // the splash curtain lift (story 1.6)
};

/** The same curves as CSS strings, for WAAPI and inline styles. */
export const easeCss = {
  out: 'cubic-bezier(0.23, 1, 0.32, 1)',
  inOut: 'cubic-bezier(0.77, 0, 0.175, 1)',
  drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
  hover: 'ease',
  curtain: 'cubic-bezier(0.76, 0, 0.18, 1)',
};

/* ── Durations (milliseconds) ───────────────────────────────────────────── */

export const ms = {
  press: 160,
  pressIn: 100, // the press going in, quicker than the 160 ms release (--km-dur-press-in; D11.14)
  hover: 150,
  tooltip: 150,
  popover: 180,
  swap: 200,
  enter: 240,
  modal: 240,
  sheet: 400,
  sheetQuick: 260, // Booking's sheets (--km-dur-sheet-quick; 31 Dec design)
  step: 280, // Booking: one step sliding in for another, and the step ring (--km-dur-step)
  toast: 400,
  exit: 150,
  page: 220,
  open: 440, // a therapist's profile sliding in over the list (--km-dur-open)
  navWait: 120, // route change: how long a move may take before the top bar shows (--km-dur-nav-wait; D11.14)
  navCrawl: 2400, // route change: the top bar's crawl while the next page loads (--km-dur-nav-crawl; D11.14)
  stagger: 45,
  // Loops and the curtain (story 1.6, the 12 Dec design)
  ringTurn: 8000, // profile ring: one turn per 8 s (P3)
  sheen: 4000, // Book-button sheen: one sweep per period (Figma: 3 sweeps in 12 s, story 3.15)
  sheenPay: 2000, // Booking's Pay button: the same sheen on a 2 s loop (Figma 7858:85934, story 3.3)
  curtain: 1100, // the splash curtain's lift
  curtainDelay: 180, // the splash panel's wait before it lifts
  curtainFade: 320, // the splash wordmark's fade as the panel goes
  curtainSettle: 420, // the splash wordmark's small lift as the panel goes
  bookedTurn: 700, // Booked: the sparkle's turn (story 4.4; = BOOKED_TICK_MS)
  bookedMorph: 400, // Booked: the sparkle turning into the tick (story 4.4)
  sheetRise: 260, // Booking's sheets (31 Dec design; --km-dur-sheet-rise)
  shake: 320, // a wrong code's one shake (--km-dur-shake)
  bookedLand: 520, // Booked: the clover opening (--km-dur-booked-land)
  bookedTick: 260, // Booked: its tick drawing itself (--km-dur-booked-tick)
  ticket: 600, // Booked: the clover lifting as the ticket slides up (--km-dur-ticket)
  cloud: 40000, // a cloud's 24 px drift, one way (--km-dur-cloud)
  heroLine: 600, // Home's hero: the turning line's crossfade (--km-dur-hero-line; D7b)
  pulse: 1400, // loading placeholders' opacity pulse, there and back (--km-dur-pulse; D7b)
};

/** The card concern marquee's speed, px per second (--km-marquee-speed). */
export const marqueeSpeed = 30; // Figma: 361 px per 12 s (story 3.15)

/** The page transition's slide between listing, profile and booking, px (--km-page-shift; D1.4). */
export const pageShift = 12;

/** The same durations in seconds, for motion/react. */
export const sec = Object.fromEntries(Object.entries(ms).map(([k, v]) => [k, v / 1000]));

/** Springs, for gestures and anything that must stay interruptible. */
export const spring = {
  /** Drag release, sheets that follow a finger. */
  gentle: { type: 'spring', duration: 0.5, bounce: 0.2 },
  /** Small UI that should settle without overshoot (toggles, indicators). */
  snappy: { type: 'spring', duration: 0.35, bounce: 0 },
};

/* ── motion/react presets ─────────────────────────────────────────────── */

const t = (duration, curve = ease.out) => ({ duration, ease: curve });

/** Spread onto a motion element: <motion.div {...presets.modal} />. */
export const presets = {
  fade: {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: t(sec.swap) },
    exit: { opacity: 0, transition: t(sec.exit) },
  },
  scrim: {
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: t(sec.modal) },
    exit: { opacity: 0, transition: t(sec.exit) },
  },
  modal: {
    initial: { opacity: 0, y: 8, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1, transition: t(sec.modal) },
    exit: { opacity: 0, scale: 0.98, transition: t(sec.exit) },
  },
  popover: {
    initial: { opacity: 0, y: -4, scale: 0.97 },
    animate: { opacity: 1, y: 0, scale: 1, transition: t(sec.popover) },
    exit: { opacity: 0, scale: 0.98, transition: t(sec.exit) },
  },
  sheet: {
    initial: { y: '100%' },
    animate: { y: 0, transition: t(sec.sheet, ease.drawer) },
    exit: { y: '100%', transition: t(0.2) },
  },
  rise: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0, transition: t(sec.enter) },
    exit: { opacity: 0, transition: t(sec.exit) },
  },
  /** Something arriving that deserves a small moment (rare: success, first-time). */
  pop: {
    initial: { opacity: 0, scale: 0.9 },
    animate: { opacity: 1, scale: 1, transition: spring.gentle },
    exit: { opacity: 0, scale: 0.98, transition: t(sec.exit) },
  },
};

/** A container whose children stagger in: <motion.ul variants={list} initial="hidden" animate="show">. */
export const list = {
  hidden: {},
  show: { transition: { staggerChildren: sec.stagger } },
};
export const listItem = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: t(sec.enter) },
};

/**
 * Reduced-motion version of a preset: keeps the opacity, drops movement.
 * const reduce = useReducedMotion(); <motion.div {...(reduce ? calm(presets.modal) : presets.modal)} />
 */
export function calm(preset) {
  const strip = (s) =>
    s && typeof s === 'object'
      ? { opacity: s.opacity ?? 1, ...(s.transition ? { transition: { duration: sec.swap } } : {}) }
      : s;
  return { initial: strip(preset.initial), animate: strip(preset.animate), exit: strip(preset.exit) };
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Keep an element mounted while its exit animation plays (the CSS primitives
 * animate out when data-closing is set).
 *
 *   const { mounted, closing } = useMotionPresence(open);
 *   if (!mounted) return null;
 *   <div className="km-scrim" data-closing={closing || undefined}>
 *     <div className="km-modal" data-closing={closing || undefined}>…</div>
 *   </div>
 */
export function useMotionPresence(open, exitMs = ms.exit) {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    clearTimeout(timer.current);
    if (open) {
      setMounted(true);
      setClosing(false);
      return undefined;
    }
    if (!mounted) return undefined;
    if (prefersReducedMotion()) {
      setMounted(false);
      return undefined;
    }
    setClosing(true);
    timer.current = setTimeout(() => {
      setMounted(false);
      setClosing(false);
    }, exitMs);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, exitMs]);

  return { mounted, closing };
}

/**
 * Run a one-off animation with the Web Animations API (off the main thread,
 * no library). Skipped under reduced motion unless the keyframes only fade.
 *   animateEl(node, 'fade');  animateEl(node, 'rise');
 */
const WAAPI = {
  fade: { frames: [{ opacity: 0 }, { opacity: 1 }], duration: ms.page },
  rise: { frames: [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], duration: ms.enter },
};
export function animateEl(el, name = 'fade') {
  const p = WAAPI[name];
  if (!el?.animate || !p) return null;
  const frames = prefersReducedMotion() ? WAAPI.fade.frames : p.frames;
  return el.animate(frames, { duration: p.duration, easing: easeCss.out });
}
