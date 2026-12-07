'use client';

/**
 * The sidebar's badge counts (admin redesign S1.4), keyed by the nav items'
 * countKey (see COUNT_KEYS in ./nav.js):
 *
 *   const { counts, refresh } = useNavCounts(role);
 *   counts → { tasksOpen: 3, inboxUnread: 0, leadsToCall: null, ... }
 *
 * A count the backend could not work out is null, and its badge shows nothing.
 *
 * /api/admin/* allows 100 requests per 15 minutes per person, shared by every
 * admin page, so this stays cheap:
 * - one GET /admin/nav-counts when the shell mounts (or the tab first shows),
 * - then one 60 seconds after the last, only while the tab is visible,
 * - and one when the window regains focus or the tab shows again, but never
 *   within 30 seconds of the last.
 * That is 15 requests per 15 minutes while an admin keeps the tab open, and at
 * most 30 however often they switch windows. refresh() fetches at once (the
 * inbox calls it after marking items seen).
 *
 * Only admins and superadmins poll; for anyone else (or while auth loads) it
 * returns no counts and makes no requests.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { adminApi } from '@/lib/backendApi';
import { COUNT_KEYS } from './nav';

export const NAV_COUNTS_INTERVAL_MS = 60_000;
export const NAV_COUNTS_MIN_GAP_MS = 30_000;

const NO_COUNTS = Object.freeze({});

/**
 * The shell's counts for the pages inside it, so a page (Home's queue) can
 * show them without asking the server again: { counts, refresh } from the
 * shell's useNavCounts, or null outside the shell.
 */
export const NavCountsContext = createContext(null);

/** The shell's { counts, refresh }, or null outside the admin shell. */
export function useShellNavCounts() {
  return useContext(NavCountsContext);
}
const POLLING_ROLES = ['admin', 'superadmin'];

/** Keep the known keys; anything that is not a finite number becomes null. */
export function normalizeNavCounts(data) {
  const out = {};
  for (const key of COUNT_KEYS) {
    const value = data?.[key];
    out[key] = typeof value === 'number' && Number.isFinite(value) ? value : null;
  }
  return out;
}

const isVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

export function useNavCounts(role) {
  const enabled = POLLING_ROLES.includes(role);
  const [counts, setCounts] = useState(NO_COUNTS);
  // The running poller's fetch, for refresh(); null while not polling.
  const fetchRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    let timer = null;
    let inFlight = false;
    let lastFetch = 0;

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        // Hidden: stop here; showing the tab again fetches and restarts the clock.
        if (isVisible()) fetchNow();
      }, NAV_COUNTS_INTERVAL_MS);
    };

    async function fetchNow() {
      if (inFlight) return;
      inFlight = true;
      lastFetch = Date.now();
      clearTimeout(timer);
      try {
        const res = await adminApi.getNavCounts();
        if (alive && res?.data) setCounts(normalizeNavCounts(res.data));
      } catch {
        // Keep the last counts; the next tick tries again.
      } finally {
        inFlight = false;
        if (alive) schedule();
      }
    }

    const onWake = () => {
      if (!isVisible()) return;
      if (Date.now() - lastFetch < NAV_COUNTS_MIN_GAP_MS) return;
      fetchNow();
    };

    fetchRef.current = fetchNow;
    if (isVisible()) fetchNow();
    window.addEventListener('focus', onWake);
    document.addEventListener('visibilitychange', onWake);
    return () => {
      alive = false;
      clearTimeout(timer);
      if (fetchRef.current === fetchNow) fetchRef.current = null;
      window.removeEventListener('focus', onWake);
      document.removeEventListener('visibilitychange', onWake);
    };
  }, [enabled]);

  const refresh = useCallback(() => {
    fetchRef.current?.();
  }, []);

  return { counts: enabled ? counts : NO_COUNTS, refresh };
}
