'use client';

/**
 * Cookie choices: necessary (always on), analytics, advertising.
 *
 * Opens on every public page until the visitor chooses; scrolling, moving on or Escape is
 * no choice (story 6.2). The footer's "Cookie settings" (openConsentSettings in
 * @/analytics) opens it again with the present choices. Staff areas never show it.
 * It waits for the visitor's country: India is not asked until 13 May 2027 (analytics/consent.js).
 *
 * It keeps out of the way: ./bannerPlace stands it above a bar at the foot of the window,
 * and it steps aside, with what was ticked, while a sheet, menu or dialog is open
 * (lib/openOverlays) or the on-screen keyboard is up (lib/useKeyboardInset).
 */

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SETTINGS_EVENT, chooseCookies, getConsent, isPlaceKnown, isStaffArea, onConsent, onPlace, visitGeo } from '@/analytics';
import { Button } from '@/components/primitives/Button';
import { Checkbox } from '@/components/primitives/Checkbox';
import { useAnyOverlayOpen } from '@/lib/openOverlays';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import '@/styles/sticky-page.css';
import { placeBanner } from './bannerPlace';
import styles from './ConsentBanner.module.css';

const nothingToAsk = () => Boolean(getConsent()) || !isPlaceKnown();
const onChange = (fn) => { const offs = [onConsent(fn), onPlace(fn)]; return () => offs.forEach((off) => off()); };
const NONE = { analytics: false, advertising: false };

export default function ConsentBanner() {
  const pathname = usePathname();
  const chosen = useSyncExternalStore(onChange, nothingToAsk, () => true); // not in the server HTML
  const aside = useAnyOverlayOpen();
  const [settings, setSettings] = useState(false); // opened from "Cookie settings"
  const [choosing, setChoosing] = useState(false);
  const [ticked, setTicked] = useState(NONE);
  const panel = useRef(null);
  const opener = useRef(null);
  const open = (settings || !chosen) && !isStaffArea(pathname);

  useEffect(() => {
    const reopen = () => {
      const { analytics, advertising } = getConsent() || NONE;
      opener.current = document.activeElement;
      setTicked({ analytics, advertising });
      setSettings(true);
      setChoosing(true);
      panel.current?.focus({ preventScroll: true }); // already open
    };
    window.addEventListener(SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(SETTINGS_EVENT, reopen);
  }, []);

  useEffect(() => { if (!isStaffArea(pathname)) visitGeo(); }, [pathname]); // once per page load
  useKeyboardInset({ enabled: open });
  useLayoutEffect(() => (open ? placeBanner(panel.current) : undefined), [open]);
  // The button that was pressed is gone, or was in the footer: go on from the choices.
  useEffect(() => { if (open && choosing) panel.current.focus({ preventScroll: true }); }, [open, choosing]);

  if (!open) return null;

  const choose = (choice) => {
    chooseCookies(choice, settings ? 'settings' : 'banner');
    if (settings) opener.current?.focus({ preventScroll: true });
    setSettings(false);
    setChoosing(false);
    setTicked(NONE);
  };
  const tick = (name) => (on) => setTicked((t) => ({ ...t, [name]: on }));

  return (
    <div
      ref={panel}
      className={styles.banner}
      // Held still, on top, while the page changes (app/motion.css). Set here: a CSS module renames it.
      style={{ viewTransitionName: 'k-cookies' }}
      role="dialog"
      aria-live="polite"
      aria-label="Cookie choices"
      tabIndex={-1}
      data-aside={aside || undefined}
      data-cookie-banner=""
      data-k-sticky-page="" // a page's sticky bar stays at the foot under the banner (styles/sticky-page.css)
    >
      <div className={styles.copy}>
        <p className={styles.title}>Your privacy</p>
        <p className={styles.text}>
          Koott uses cookies to keep the site working and, with your permission, to understand which pages help
          people find a therapist. We never share what you read or write about your wellbeing with advertisers.{' '}
          <Link href="/privacy-policy" className={styles.link}>Privacy policy</Link>
        </p>
        {choosing && (
          <div className={styles.options}>
            <Checkbox isSelected isDisabled><b>Necessary</b> — sign-in, booking and payment. Always on.</Checkbox>
            <Checkbox isSelected={ticked.analytics} onChange={tick('analytics')}><b>Analytics</b> — how the site is used, measured by Koott.</Checkbox>
            <Checkbox isSelected={ticked.advertising} onChange={tick('advertising')}><b>Advertising</b> — lets ad platforms know an ad led to a booking.</Checkbox>
          </div>
        )}
      </div>
      <div className={styles.actions}>
        {choosing ? (
          <Button className={styles.wide} onPress={() => choose(ticked)}>Save choices</Button>
        ) : (
          <>
            {/* The same kind and size: no is as easy as yes. */}
            <Button kind="secondary" onPress={() => choose({ analytics: true, advertising: true })}>Accept all</Button>
            <Button kind="secondary" onPress={() => choose(NONE)}>Only necessary</Button>
            <Button kind="ghost" className={styles.wide} onPress={() => setChoosing(true)}>Choose</Button>
          </>
        )}
      </div>
    </div>
  );
}
