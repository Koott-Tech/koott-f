'use client';

/**
 * Warms /book/<slug> the moment a visitor chooses it (Book now on a card, a slot or plan on
 * a profile, …): the therapist and plans the page loads first (lib/bookingData). The click
 * itself goes on as usual. Since the 31 Dec design the mobile number is asked inside
 * booking, after the plan, so nothing is asked over the page the visitor is on.
 *
 * Package bookings (?package=) load their own way.
 */

import { useEffect } from 'react';
import { warmBooking } from '@/lib/bookingData';

// Shared with BookingFlow: the number verified by code, kept for this tab (token lasts 2 h).
export const VERIFIED_KEY = 'koott_verified_phone';
export const VERIFIED_FOR_MS = 110 * 60 * 1000;

const BOOK_PATH = /^\/book\/([^/]+)\/?$/;

/** The slug when href is a booking link this warms, else null. */
function bookingSlug(href) {
  try {
    const url = new URL(href, window.location.href);
    if (url.origin !== window.location.origin) return null;
    const m = url.pathname.match(BOOK_PATH);
    if (!m || url.searchParams.has('package')) return null;
    return decodeURIComponent(m[1]);
  } catch (_) {
    return null;
  }
}

const warm = (href) => {
  const slug = bookingSlug(href);
  if (slug) warmBooking(slug);
};

/** Start booking from code (router.push callers). */
export function openBooking(router, href) {
  if (typeof window !== 'undefined') warm(href);
  router.push(href);
}

export default function BookingGate() {
  // Booking links anywhere on the page.
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
      warm(a.getAttribute('href'));
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
  return null;
}
