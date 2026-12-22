'use client';

/**
 * FoldText (D11.2): text that folds in piece by piece around a hinge, adapted
 * from React Bits' <FoldText> (source the user supplied: _bmad-output/…/
 * design-update-2026-12-19/foldtext/). Same model: each piece (a letter or a
 * word) turns from `foldAngle` to flat around its hinge while it fades in, with
 * a crease shade that clears as it opens; a gsap timeline drives a 0→1 `t` per
 * piece with a stagger, and in a loop a fold-back `f`.
 *
 * Changes from the source, for Koott:
 * - `phrases`: a loop runs through several phrases. Each one folds in, holds
 *   for `hold` s, folds out, then the next folds in.
 * - The user's twist: a piece is blurred as it arrives (`blurIn` px, clearing
 *   as it opens) and, on the way out, blurs (`blurOut`) and dims to `dimTo`
 *   before it folds away.
 * - The first phrase is drawn as plain text (the server's HTML and the first
 *   paint); it is split into pieces only when it starts to fold out.
 * - It holds while `paused`, while the tab is hidden and while it is off screen.
 * - Reduced motion: no folding; the phrases swap as plain text.
 * - Dropped: the blinds style, hover refold and the scroll trigger (unused).
 * - A CSS module, not a global stylesheet.
 *
 * Screen readers get the phrase on show once, as text; the pieces are hidden.
 *
 * Props: `phrases` (string[]) or `text`, `trigger` ('loop' | 'mount'),
 * `splitBy` ('char' | 'word'), `hinge` ('top' | 'bottom' | 'left' | 'right'),
 * `foldStyle` ('paper' | 'flip'), `duration`, `stagger`, `staggerFrom`,
 * `foldAngle`, `ease`, `perspective`, `creaseShading`, `hold`, `blurIn`,
 * `blurOut`, `dimTo`, `paused`, `onPhrase(index)`, `className`, `style`,
 * `visualProps` (attributes for the drawn text, e.g. a test hook).
 * The root carries `--fold-chars` (the phrase's length) for fitting its size.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';
import clsx from 'clsx';
import s from './FoldText.module.css';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

const HINGES = {
  top: { origin: '50% 0%', axis: 'rotateX', sign: -1 },
  bottom: { origin: '50% 100%', axis: 'rotateX', sign: 1 },
  left: { origin: '0% 50%', axis: 'rotateY', sign: 1 },
  right: { origin: '100% 50%', axis: 'rotateY', sign: -1 },
};

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * One piece's look at unfold `t` and fold-back `f` (both 0→1, before easing).
 * On the way out the piece blurs, dims and folds away together: the blur and
 * dim run over the first `DIM_SPAN` of `f` and the fold starts only `FOLD_LAG`
 * after them (user, 19 Dec: one exit, not blur-then-fold). `progress` is how
 * open it is (1 = flat).
 */
export const DIM_SPAN = 0.45;
export const FOLD_LAG = 0.06;
export function pieceState(t, f, { unfoldEase = (x) => x, foldEase = (x) => x, blurIn = 0, blurOut = 0, dimTo = 1 } = {}) {
  const open = unfoldEase(clamp(t, 0, 1));
  const dim = clamp(f / DIM_SPAN, 0, 1);
  const fold = foldEase(clamp((f - FOLD_LAG) / (1 - FOLD_LAG), 0, 1));
  const progress = open * (1 - fold);
  return {
    progress,
    opacity: clamp(open * (1 - (1 - dimTo) * dim) * (1 - fold), 0, 1),
    blur: blurIn * (1 - open) + blurOut * dim,
  };
}

function Pieces({ text, splitBy, hinge, hidden }) {
  const piece = (content, key) => (
    <span className={s.segment} key={key}>
      <span
        className={s.piece}
        data-fold-piece=""
        data-fold-hinge={hinge}
        data-fold-text={content}
        style={hidden ? { opacity: 0 } : undefined}
      >
        {content}
      </span>
    </span>
  );
  return text.split(/(\s+)/).map((part, i) => {
    if (!part) return null;
    if (/^\s+$/.test(part)) return part;
    if (splitBy === 'word') return piece(part, `w${i}`);
    return <span className={s.word} key={`w${i}`}>{Array.from(part).map((ch, j) => piece(ch, `c${i}-${j}`))}</span>;
  });
}

export default function FoldText({
  phrases,
  text = '',
  trigger = 'loop',
  splitBy = 'char',
  hinge = 'top',
  foldStyle = 'paper',
  duration = 0.65,
  stagger = 0.045,
  staggerFrom = 'start',
  foldAngle = 92,
  ease = 'power3.out',
  perspective = 700,
  creaseShading = 0.55,
  hold = 1.4,
  blurIn = 6,
  blurOut = 4,
  dimTo = 0.3,
  paused = false,
  onPhrase,
  className,
  style,
  visualProps,
}) {
  const list = useMemo(() => (phrases?.length ? phrases : [text]), [phrases, text]);
  const loop = trigger === 'loop' && list.length > 1;
  const safeHinge = HINGES[hinge] ? hinge : 'top';
  const rootRef = useRef(null);
  const tlRef = useRef(null);
  // mode: 'still' plain text (server, first paint, reduced motion);
  // 'shown' pieces open, about to fold out; 'in' pieces folding in.
  const [step, setStep] = useState({ index: 0, mode: 'still' });
  const [reduce, setReduce] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [tabShown, setTabShown] = useState(true);
  const canRun = !paused && onScreen && tabShown;
  const canRunRef = useRef(canRun);
  useIsoLayoutEffect(() => { canRunRef.current = canRun; }, [canRun]);

  const onPhraseRef = useRef(onPhrase);
  useEffect(() => { onPhraseRef.current = onPhrase; }, [onPhrase]);
  useEffect(() => { onPhraseRef.current?.(step.index); }, [step.index]);

  // Reduced motion, the tab's visibility, and whether the text is on screen.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const readMq = () => setReduce(Boolean(mq?.matches));
    const readTab = () => setTabShown(document.visibilityState !== 'hidden');
    readMq();
    readTab();
    mq?.addEventListener?.('change', readMq);
    document.addEventListener('visibilitychange', readTab);
    const el = rootRef.current;
    const io = el && typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting))
      : null;
    io?.observe(el);
    return () => {
      mq?.removeEventListener?.('change', readMq);
      document.removeEventListener('visibilitychange', readTab);
      io?.disconnect();
    };
  }, []);

  const next = (i) => (i + 1) % list.length;
  const cycle = duration + stagger * 12 + hold + duration * 0.75;

  // Reduced motion: a plain swap every cycle, nothing moves.
  useEffect(() => {
    if (!reduce || !loop || !canRun) return undefined;
    const id = setInterval(() => setStep(({ index }) => ({ index: next(index), mode: 'still' })), cycle * 1000);
    return () => clearInterval(id);
  }, [reduce, loop, canRun, cycle]); // eslint-disable-line react-hooks/exhaustive-deps -- next reads list.length only

  // The fold: one gsap timeline per step.
  useIsoLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || reduce) return undefined;
    const { axis, sign, origin } = HINGES[safeHinge];
    const unfoldEase = gsap.parseEase(ease) || gsap.parseEase('power3.out');
    const foldEase = gsap.parseEase('power2.in');
    const angle = foldStyle === 'flip' ? 180 : clamp(foldAngle, 0, 180);
    const crease = clamp(creaseShading, 0, 1);
    const staggerVars = { each: Math.max(0, stagger), from: staggerFrom };
    const tl = gsap.timeline({ paused: !canRunRef.current });
    tlRef.current = tl;

    if (step.mode === 'still') {
      // The first phrase holds as plain text, then splits and folds out.
      if (loop) tl.call(() => setStep({ index: step.index, mode: 'shown' }), null, hold);
      else if (trigger === 'mount') tl.call(() => setStep({ index: step.index, mode: 'in' }), null, 0);
      return () => tl.kill();
    }

    const pieces = Array.from(root.querySelectorAll('[data-fold-piece]')).map((element) => {
      element.style.transformOrigin = foldStyle === 'flip' ? '50% 50%' : origin;
      return { element, t: step.mode === 'shown' ? 1 : 0, f: 0 };
    });
    const opts = { unfoldEase, foldEase, blurIn, blurOut, dimTo };
    const render = () => {
      pieces.forEach((p) => {
        const { progress, opacity, blur } = pieceState(p.t, p.f, opts);
        const lift = foldStyle === 'flip' ? 0.45 * Math.sin(Math.PI * clamp(progress, 0, 1)) : 0;
        const turn = `${axis}(${sign * (1 - progress) * angle}deg)`;
        // Through custom properties, not inline styles, so the reduced-motion rules win.
        p.element.style.setProperty('--fold-turn', lift > 0.001 ? `translateZ(${lift}em) ${turn}` : turn);
        p.element.style.opacity = String(opacity);
        p.element.style.setProperty('--fold-blur', blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none');
        p.element.style.setProperty('--fold-crease', String(crease * clamp(1 - progress, 0, 1)));
      });
    };
    tl.eventCallback('onUpdate', render);
    if (step.mode === 'in') {
      tl.to(pieces, { t: 1, duration, ease: 'none', stagger: staggerVars });
    }
    if (loop) {
      tl.to(pieces, { f: 1, duration: duration * 0.75, ease: 'none', stagger: staggerVars }, step.mode === 'in' ? `+=${hold}` : 0);
      tl.call(() => setStep({ index: next(step.index), mode: 'in' }));
    }
    render();
    return () => { tl.kill(); gsap.killTweensOf(pieces); };
  }, [step, reduce, loop, trigger, safeHinge, foldStyle, foldAngle, creaseShading, duration, stagger, staggerFrom, ease, hold, blurIn, blurOut, dimTo]);

  // Hold where it is while paused, hidden or off screen.
  useEffect(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (canRun) tl.resume(); else tl.pause();
  }, [canRun, step]);

  const shown = list[step.index] ?? '';
  const still = reduce || step.mode === 'still';
  return (
    <span
      ref={rootRef}
      className={clsx(s.root, className)}
      style={{ '--fold-perspective': `${Math.max(120, perspective)}px`, '--fold-chars': shown.length, ...style }}
    >
      <span className={s.srOnly}>{shown}</span>
      <span className={s.visual} aria-hidden="true" {...visualProps}>
        {still ? shown : <Pieces key={`${step.index}-${step.mode}`} text={shown} splitBy={splitBy} hinge={safeHinge} hidden={step.mode === 'in'} />}
      </span>
    </span>
  );
}
