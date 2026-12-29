'use client';

/**
 * The sheet a therapist's profile opens in (lib/profileOpening says why). In the
 * root layout, outside the providers that are drawn anew between pages, so it
 * stays put while the page changes under it.
 *
 *   in     slides in from the right (a phone: the whole screen; from 768: a short
 *          slide with a fade, under the site header). It starts once the sheet has
 *          been painted, in place but unseen: Safari would otherwise spend most of
 *          the slide on that first paint and show only its end. The page changes as the
 *          sheet comes to rest.
 *   out    the profile is behind it: fades away, 160 ms.
 *   close  Back was pressed before the profile came: slides out again.
 *
 * Transform and opacity only, so it runs on the compositor. Reduced motion: a fade.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  GIVE_UP_MS, endOpening, getOpening, noOpening, subscribeOpening, updateOpening,
} from '@/lib/profileOpening';
import { NAV_PENDING_ATTR } from '@/components/site/NavPendingHint';
import styles from './ProfileOpening.module.css';

/* When the page changes: 360 of the slide's 440 ms in, 2 px from rest. `out` and
   `close` end on animationend, or by this clock if it never comes (a hidden tab). */
const LATEST = { in: 360, out: 320, close: 400 };

export default function ProfileOpening() {
  const opening = useSyncExternalStore(subscribeOpening, getOpening, noOpening);
  return opening ? <Sheet key={opening.id} opening={opening} /> : null;
}

function Sheet({ opening }) {
  const { id, href, from, phase, leaving, content } = opening;
  const router = useRouter();
  const path = usePathname();
  const arrived = path !== from;
  const pushed = useRef(false);
  const ref = useRef(null);
  const [painted, setPainted] = useState(false);
  /* iPhone Safari cuts everything fixed off above its floating toolbar, where the
     list would show on under the sheet: a strip of the document itself covers it. */
  const [footTop] = useState(() => window.scrollY + window.innerHeight - 1);

  const phaseOver = useCallback(() => {
    if (getOpening()?.id !== id) return;
    if (phase !== 'in') { endOpening(id); return; }
    if (pushed.current) return;
    pushed.current = true;
    router.push(href);
  }, [id, href, phase, router]);

  useEffect(() => {
    // The sheet is the answer to the tap; the waiting bar at the top is not needed too.
    document.documentElement.removeAttribute(NAV_PENDING_ATTR);
    router.prefetch(href);
    const t = window.setTimeout(() => endOpening(id), GIVE_UP_MS);
    return () => window.clearTimeout(t);
  }, [id, href, router]);

  useEffect(() => {
    const show = () => setPainted(true);
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(show); });
    const t = window.setTimeout(show, 200); // a hidden tab draws no frames
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); };
  }, []);

  useEffect(() => {
    if (!painted) return undefined;
    const t = window.setTimeout(phaseOver, LATEST[phase]);
    return () => window.clearTimeout(t);
  }, [painted, phase, phaseOver]);

  /* The page has changed: once the profile has been painted, let it through. */
  useEffect(() => {
    if (!arrived || leaving) return undefined;
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => updateOpening(id, { phase: 'out' }));
    });
    return () => cancelAnimationFrame(raf);
  }, [arrived, leaving, id]);

  /* Back on the list after leaving early. */
  useEffect(() => {
    if (leaving && !arrived) updateOpening(id, { phase: 'close' });
  }, [leaving, arrived, id]);

  /* The browser's own Back while the sheet is up. */
  useEffect(() => {
    const onPop = () => {
      if (arrived) updateOpening(id, { leaving: true });
      else endOpening(id);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [arrived, id]);

  /* The sheet's Back button (the only control in it that is live). */
  const onClick = (e) => {
    if (!e.target.closest?.('[data-opening-back]') || leaving) return;
    if (arrived) { router.back(); return; } // popstate does the rest
    // Still loading: staying here replaces the move that is on its way.
    if (pushed.current) router.replace(window.location.pathname + window.location.search, { scroll: false });
    pushed.current = true;
    updateOpening(id, { leaving: true });
  };

  return (
    <>
      <div className={styles.sheet} data-profile-sheet={phase} data-painted={painted || undefined} ref={ref} onClick={onClick}
        onAnimationEnd={(e) => { if (e.target === ref.current) phaseOver(); }}>
        {content}
      </div>
      {!arrived && (
        <div className={styles.foot} style={{ top: footTop }} aria-hidden="true">
          <i data-phase={phase} data-painted={painted || undefined} />
        </div>
      )}
    </>
  );
}
