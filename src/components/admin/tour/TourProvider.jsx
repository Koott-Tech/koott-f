'use client';

import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';
import { TOURS, markTourDone, markWhatsNewSeen } from './tours';

const TourContext = createContext({ start: () => {}, active: null });

/** { start(tourId, stepIndex = 0), active } — start a guided tour from anywhere in the shell. */
export function useTour() {
  return useContext(TourContext);
}

/** How long a step waits for its element (a page loading) before showing in the middle. */
export const TARGET_WAIT_MS = 4000;
const PAD = 6;
const GAP = 12;
const CARD_W = 340;

/** The first element matching `selector` that is laid out on screen, or null. */
export function findVisible(selector) {
  if (!selector || typeof document === 'undefined') return null;
  for (const el of document.querySelectorAll(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

/**
 * Where the card goes: under the target, else above, else beside it, else
 * centred; always inside the window. rect: the target's box or null.
 */
export function placeCard(rect, card, view) {
  const w = Math.min(card.width, view.width - 16);
  const center = { top: Math.max(8, (view.height - card.height) / 2), left: (view.width - w) / 2 };
  if (!rect) return center;
  const clampLeft = (left) => Math.min(Math.max(8, left), view.width - w - 8);
  const midLeft = clampLeft(rect.left + rect.width / 2 - w / 2);
  if (rect.bottom + GAP + card.height <= view.height - 8) return { top: rect.bottom + GAP, left: midLeft };
  if (rect.top - GAP - card.height >= 8) return { top: rect.top - GAP - card.height, left: midLeft };
  const top = Math.min(Math.max(8, rect.top), view.height - card.height - 8);
  if (rect.right + GAP + w <= view.width - 8) return { top, left: rect.right + GAP };
  if (rect.left - GAP - w >= 8) return { top, left: rect.left - GAP - w };
  return center;
}

/**
 * TourProvider: guided tours over the admin shell (What's new). One step at a
 * time: it opens the step's page, waits for its element, scrolls it into
 * view and lights it up with a card beside it (Back, Next, Skip). The page
 * underneath can't be clicked while a tour runs. → / ← move, Esc ends.
 * Finishing marks the tour done (localStorage) and What's new as seen.
 */
export default function TourProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [active, setActive] = useState(null); // { id, index }
  const start = useCallback((id, index = 0) => {
    if (TOURS[id]) setActive({ id, index });
  }, []);
  const value = useMemo(() => ({ start, active }), [start, active]);

  const tour = active ? TOURS[active.id] : null;
  const step = tour ? tour.steps[active.index] : null;

  const end = useCallback(
    (finished) => {
      if (active && finished) markTourDone(active.id);
      if (active) markWhatsNewSeen();
      setActive(null);
    },
    [active],
  );
  const go = useCallback(
    (delta) => {
      setActive((a) => {
        if (!a) return a;
        const next = a.index + delta;
        if (next < 0) return a;
        if (next >= TOURS[a.id].steps.length) return a;
        return { ...a, index: next };
      });
    },
    [],
  );
  const isLast = tour ? active.index === tour.steps.length - 1 : false;
  const next = useCallback(() => (isLast ? end(true) : go(1)), [isLast, end, go]);

  // Open the step's page.
  useEffect(() => {
    if (step?.path && pathname !== step.path) router.push(step.path);
  }, [step, pathname, router]);

  // Find the step's element (waiting for the page), then follow it.
  const [rect, setRect] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setRect(null);
    setReady(false);
    if (!step) return undefined;
    if (step.path && pathname !== step.path) return undefined;
    if (!step.target) {
      setReady(true);
      return undefined;
    }
    let el = null;
    let stopped = false;
    const started = Date.now();
    const measure = () => {
      if (!el?.isConnected) return;
      const r = el.getBoundingClientRect();
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom, right: r.right });
    };
    const look = () => {
      if (stopped) return;
      el = findVisible(step.target);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 64 || r.bottom > window.innerHeight - 80) el.scrollIntoView({ block: 'center', behavior: 'instant' });
        measure();
        setReady(true);
        return;
      }
      if (Date.now() - started > TARGET_WAIT_MS) {
        setReady(true); // not on screen here: show the card in the middle
        return;
      }
      timer = setTimeout(look, 120);
    };
    let timer = setTimeout(look, 60);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [step, pathname]);

  return (
    <TourContext.Provider value={value}>
      {children}
      {step && ready ? (
        <TourStep
          key={`${active.id}:${active.index}`}
          tour={tour}
          index={active.index}
          step={step}
          rect={rect}
          isLast={isLast}
          onBack={() => go(-1)}
          onNext={next}
          onEnd={() => end(false)}
        />
      ) : null}
    </TourContext.Provider>
  );
}

function TourStep({ tour, index, step, rect, isLast, onBack, onNext, onEnd }) {
  const titleId = useId();
  const cardRef = useRef(null);
  const nextRef = useRef(null);
  const [pos, setPos] = useState(null);
  const spot = rect
    ? { top: rect.top - PAD, left: rect.left - PAD, width: rect.width + PAD * 2, height: rect.height + PAD * 2 }
    : null;

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const box = card.getBoundingClientRect();
    const r = spot ? { ...spot, bottom: spot.top + spot.height, right: spot.left + spot.width } : null;
    setPos(placeCard(r, { width: CARD_W, height: box.height }, { width: window.innerWidth, height: window.innerHeight }));
    // spot is derived from rect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rect]);

  useEffect(() => {
    const previous = document.activeElement;
    nextRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onEnd();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onBack();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [onBack, onNext, onEnd]);

  return (
    <div className="fixed inset-0 z-[150]" data-testid="tour">
      {/* Blocks the page underneath; the light around the target is a big shadow. */}
      {spot ? (
        <div
          aria-hidden
          className="pointer-events-none fixed rounded-2lg shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] ring-2 ring-accent-500 transition-[top,left,width,height] duration-200 ease-out motion-reduce:transition-none"
          style={spot}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-black/55" />
      )}
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-no-hint
        style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: `min(${CARD_W}px, calc(100vw - 16px))` }}
        className={cx(
          'fixed flex flex-col gap-3 rounded-2xl border border-border-button-default bg-background-primary-default p-4 shadow-dropdown',
          pos ? 'opacity-100' : 'opacity-0',
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-caption-1-medium text-text-secondary">
            {tour.title} · Step {index + 1} of {tour.steps.length}
          </span>
          <Button variant="ghost" size="xs" onClick={onEnd}>
            Skip tour
          </Button>
        </div>
        <h2 id={titleId} className="text-headline-semibold text-text-primary">
          {step.title}
        </h2>
        <p className="text-body-regular text-text-secondary">{step.body}</p>
        <div className="flex items-center justify-between gap-2">
          <div aria-hidden className="flex gap-1">
            {tour.steps.map((s, i) => (
              <span key={i} className={cx('size-1.5 rounded-full', i === index ? 'bg-accent-500' : 'bg-background-tertiary-default')} />
            ))}
          </div>
          <div className="flex gap-2">
            {index > 0 ? (
              <Button variant="secondary" size="small" onClick={onBack}>
                Back
              </Button>
            ) : null}
            <Button ref={nextRef} size="small" onClick={onNext}>
              {isLast ? 'Done' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
