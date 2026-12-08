'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import { RiCursorLine, RiFilter3Line, RiArrowGoBackLine, RiSparkling2Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';
import { findVisible, useTour } from '../tour/TourProvider';
import { hasSeenIntro, markIntroSeen, subscribeSeen } from '../tour/tours';
import { WHATS_NEW_HREF } from './WhatsNewButton';

/** How long the card takes to fly into the What's new button. */
export const FLY_MS = 550;
const BUTTON = '[data-tour="whats-new"]';
const PAD = 6;

const POINTS = [
  { icon: RiFilter3Line, text: 'Bookings has status tabs again, with more filters in the side panel.' },
  { icon: RiArrowGoBackLine, text: 'Some actions happen on the click, with Undo for 15 seconds.' },
  { icon: RiCursorLine, text: 'Rest the mouse on any icon button to see what it does.' },
];

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/**
 * WhatsNewIntro: shown once per What's new version, the first time an admin
 * opens the panel after the update. The page behind is dimmed and can't be
 * used until it's dismissed.
 *
 * 1. "intro": a card with what changed most, Take the tour / Got it.
 * 2. Got it: the card shrinks and flies into the top bar's What's new button
 *    (skipped with reduced motion).
 * 3. "spot": the button is lit up with a note under it ("Find everything that
 *    changed here"); OK (or Esc) ends it.
 * Take the tour ends it at once and starts the Getting around tour.
 * Not shown on the guide itself, or while a tour runs.
 */
export default function WhatsNewIntro() {
  const pathname = usePathname();
  const { start, active } = useTour();
  const seen = useSyncExternalStore(subscribeSeen, hasSeenIntro, () => true);
  const [phase, setPhase] = useState('intro'); // intro → fly → spot → done
  const onGuide = pathname === WHATS_NEW_HREF;

  useEffect(() => {
    if (!seen && onGuide) markIntroSeen();
  }, [seen, onGuide]);

  if (seen || onGuide || active || phase === 'done') return null;

  const finish = () => {
    markIntroSeen();
    setPhase('done');
  };
  return (
    <IntroOverlay
      phase={phase}
      onGotIt={() => setPhase(reducedMotion() ? 'spot' : 'fly')}
      onFlown={() => setPhase('spot')}
      onTour={() => {
        finish();
        start('getting-around');
      }}
      onDone={finish}
    />
  );
}

function IntroOverlay({ phase, onGotIt, onFlown, onTour, onDone }) {
  const titleId = useId();
  const cardRef = useRef(null);
  const gotItRef = useRef(null);
  const okRef = useRef(null);
  const [target, setTarget] = useState(null); // the button's box
  const [flyTo, setFlyTo] = useState(null);

  // Keep the button's box current (the top bar can reflow).
  useLayoutEffect(() => {
    const measure = () => {
      const el = findVisible(BUTTON);
      if (!el) {
        setTarget(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setTarget({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [phase]);

  // Fly: move the card's centre onto the button's and shrink it.
  useLayoutEffect(() => {
    if (phase !== 'fly') return undefined;
    const card = cardRef.current?.getBoundingClientRect();
    if (!card || !target) {
      onFlown();
      return undefined;
    }
    const dx = target.left + target.width / 2 - (card.left + card.width / 2);
    const dy = target.top + target.height / 2 - (card.top + card.height / 2);
    // Next frame, so the transition runs from where the card is now.
    const raf = requestAnimationFrame(() => setFlyTo({ dx, dy }));
    const t = setTimeout(onFlown, FLY_MS);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
    // onFlown is stable enough for one flight; target is read once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  useEffect(() => {
    if (phase === 'intro') gotItRef.current?.focus();
    if (phase === 'spot') okRef.current?.focus();
  }, [phase]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (phase === 'intro') onGotIt();
      else if (phase === 'spot') onDone();
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [phase, onGotIt, onDone]);

  const spot = target
    ? { top: target.top - PAD, left: target.left - PAD, width: target.width + PAD * 2, height: target.height + PAD * 2 }
    : null;

  return (
    <div className="fixed inset-0 z-[160]" data-testid="whats-new-intro" data-no-hint>
      {phase === 'spot' && spot ? (
        <>
          <div
            aria-hidden
            className="pointer-events-none fixed rounded-2lg shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] ring-2 ring-accent-500"
            style={spot}
          />
          <span
            aria-hidden
            className="pointer-events-none fixed rounded-2lg ring-2 ring-accent-500 motion-safe:animate-ping"
            style={spot}
          />
        </>
      ) : (
        <div
          aria-hidden
          className={cx(
            'fixed inset-0 bg-black/55 transition-opacity ease-in-out',
            phase === 'fly' && flyTo ? 'opacity-40' : 'opacity-100',
          )}
          style={{ transitionDuration: `${FLY_MS}ms` }}
        />
      )}

      {phase === 'spot' ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={cx(
            'fixed flex w-72 flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4 shadow-dropdown',
            // No button on screen (hidden): the note sits in the middle.
            !spot && 'left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2',
          )}
          style={
            spot
              ? {
                  top: spot.top + spot.height + 12,
                  left: Math.max(8, Math.min(spot.left + spot.width / 2 - 144, window.innerWidth - 296)),
                }
              : undefined
          }
        >
          <h2 id={titleId} className="text-headline-semibold text-text-primary">
            Find everything that changed here
          </h2>
          <p className="text-body-regular text-text-secondary">
            What’s new has the full guide and short tours. It’s always in the top bar.
          </p>
          <Button ref={okRef} size="small" className="self-end" onClick={onDone}>
            OK
          </Button>
        </div>
      ) : null}

      {phase !== 'spot' ? (
        <div className="fixed inset-0 flex items-center justify-center p-4">
          <div
            ref={cardRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={cx(
              'flex w-full max-w-md flex-col gap-4 rounded-2xl border border-border-button-default bg-background-primary-default p-6 shadow-dropdown',
              'transition-[transform,opacity] ease-in-out motion-reduce:transition-none',
            )}
            style={{
              transitionDuration: `${FLY_MS}ms`,
              transform: flyTo ? `translate(${flyTo.dx}px, ${flyTo.dy}px) scale(0.05)` : undefined,
              opacity: flyTo ? 0 : 1,
            }}
          >
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-accent-50 text-accent-700">
              <RiSparkling2Line className="size-5" aria-hidden />
            </span>
            <div className="flex flex-col gap-1">
              <h2 id={titleId} className="text-title-3-semibold text-text-primary">
                The admin has a new look
              </h2>
              <p className="text-body-regular text-text-secondary">
                Most things moved rather than went away. A few to know first:
              </p>
            </div>
            <ul className="flex flex-col gap-2.5">
              {POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5 text-body-regular text-text-primary">
                  <Icon className="mt-0.5 size-4 shrink-0 text-accent-700" aria-hidden />
                  {text}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="small" onClick={onTour} disabled={phase === 'fly'}>
                Take the 1-minute tour
              </Button>
              <Button ref={gotItRef} size="small" onClick={onGotIt} disabled={phase === 'fly'}>
                Got it
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
