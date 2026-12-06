'use client';

/**
 * Booking gate: the first step of booking (the mobile-number check) happens over the
 * page the visitor is on, not on /book/<slug>.
 *
 * Any same-tab click on a link to /book/<slug> (Book now on a card, a slot or plan on a
 * profile, …), or a call to openBooking(), lands here. If the visitor still has to
 * verify a number, the PhoneOtpFlow sheet rises over the current page, and while they
 * type the number and code the booking page is fetched in the background: its route
 * (router.prefetch) and the therapist + plans it loads first (lib/bookingData). Once
 * the code checks out the visitor goes to /book/<slug>, which already has everything,
 * and the sheet slides away over it.
 *
 * Visitors who need no check (a signed-in client with a number, or a number verified
 * in this tab) go straight through; their booking data is still warmed on the click.
 * Package bookings (?package=) keep their own path.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import PhoneOtpFlow from '@/components/login2/PhoneOtpFlow';
import { analyticsContext, track } from '@/analytics';
import { warmBooking } from '@/lib/bookingData';

// Shared with BookingFlow: the number verified by code, kept for this tab (token lasts 2 h).
export const VERIFIED_KEY = 'koott_verified_phone';
export const VERIFIED_FOR_MS = 110 * 60 * 1000;
const HANDOFF_KEY = 'koott_booking_handoff';
const HANDOFF_FOR_MS = 2 * 60 * 1000;
const OPEN_EVENT = 'koott:open-booking';
// If the booking page has not taken over by then, the sheet goes anyway.
const LEAVE_FALLBACK_MS = 5000;

const BOOK_PATH = /^\/book\/([^/]+)\/?$/;
const usablePhone = (p) => String(p || '').replace(/\D/g, '').length >= 8;

/** The slug when href is a booking link this gate handles, else null. */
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

function verifiedInTab() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(VERIFIED_KEY) || 'null');
    return Boolean(saved?.token && Date.now() - saved.at < VERIFIED_FOR_MS);
  } catch (_) {
    return false;
  }
}

/** What the gate left for /book/<slug>: { slug, welcome? } — read once on arrival. */
export function readBookingHandoff(slug) {
  try {
    const h = JSON.parse(sessionStorage.getItem(HANDOFF_KEY) || 'null');
    return h && h.slug === slug && Date.now() - h.at < HANDOFF_FOR_MS ? h : null;
  } catch (_) {
    return null;
  }
}

export function clearBookingHandoff() {
  try { sessionStorage.removeItem(HANDOFF_KEY); } catch (_) { /* private mode */ }
}

/** Start booking from code (router.push callers): through the gate when it is mounted. */
export function openBooking(router, href) {
  if (typeof window !== 'undefined' && window.__koottBookingGate && bookingSlug(href)) {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { href } }));
    return;
  }
  router.push(href);
}

export default function BookingGate() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, token, isAuthenticated, isLoading, login } = useAuth();
  const [target, setTarget] = useState(null);     // { href, slug, from }
  const [therapistId, setTherapistId] = useState(null);
  const leaving = useRef(false);

  const needsPhone = useCallback(() => {
    if (verifiedInTab()) return false;
    const client = isAuthenticated() && user?.role === 'client';
    return !(client && usablePhone(user?.profile?.phone_number || user?.phone_number));
  }, [isAuthenticated, user]);

  const begin = useCallback((href) => {
    const slug = bookingSlug(href);
    if (!slug) return false;
    const warm = warmBooking(slug);
    // Still working out who is signed in, or nothing to check: the page handles it.
    if (isLoading || !needsPhone()) return false;
    try { router.prefetch(href, { kind: 'full' }); } catch (_) { /* dev: no prefetch */ }
    leaving.current = false;
    setTherapistId(null);
    setTarget({ href, slug, from: window.location.pathname });
    warm.then((t) => {
      if (!t?.id) return;
      setTherapistId(t.id);
      track('booking_started', { mode: 'new' }, { psychologistId: t.id });
      track('booking_step_viewed', { step: 'phone' }, { psychologistId: t.id });
    }).catch(() => {});
    return true;
  }, [isLoading, needsPhone, router]);

  // Booking links anywhere on the page. Capture phase, so the link never navigates
  // (next/link skips a click whose default is already prevented).
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || a.hasAttribute('download') || (a.target && a.target !== '_self')) return;
      if (begin(a.getAttribute('href'))) e.preventDefault();
    };
    const onOpen = (e) => {
      const href = e.detail?.href;
      if (href && !begin(href)) router.push(href);
    };
    document.addEventListener('click', onClick, true);
    window.addEventListener(OPEN_EVENT, onOpen);
    window.__koottBookingGate = true;
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener(OPEN_EVENT, onOpen);
      window.__koottBookingGate = false;
    };
  }, [begin, router]);

  // The booking page has taken over (or the visitor went elsewhere): let the sheet go.
  useEffect(() => {
    if (target && pathname !== target.from) setTarget(null);
  }, [pathname, target]);

  const done = (r) => {
    if (!target) return;
    if (r.auth?.token) login(r.auth.user, r.auth.token, { remember: true, method: 'phone' });
    try {
      sessionStorage.setItem(VERIFIED_KEY, JSON.stringify({ phone: r.phone, token: r.token, at: Date.now() }));
      sessionStorage.setItem(HANDOFF_KEY, JSON.stringify({
        slug: target.slug,
        at: Date.now(),
        welcome: r.found && r.auth?.token ? { name: r.name, phone: r.phone } : null,
      }));
    } catch (_) { /* private mode: the booking page asks again */ }
    leaving.current = true;
    // The sheet stays up until the booking page is there, then slides away over it.
    router.push(target.href);
    window.setTimeout(() => setTarget((t) => (t && leaving.current ? null : t)), LEAVE_FALLBACK_MS);
  };

  return (
    <PhoneOtpFlow
      open={Boolean(target)}
      title="Enter your phone number"
      onClose={() => { leaving.current = false; setTarget(null); }}
      authToken={token}
      verifyExtras={{ psychologistId: therapistId || undefined, analytics: analyticsContext() }}
      createExtras={{ psychologistId: therapistId || undefined }}
      onCodeVerified={() => track('phone_verified', {}, { psychologistId: therapistId })}
      onCodeFailed={() => track('booking_step_error', { step: 'phone', code: 'otp_failed' })}
      onDone={done}
    />
  );
}
