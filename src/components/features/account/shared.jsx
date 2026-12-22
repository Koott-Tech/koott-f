'use client';

/**
 * The pieces the account screens share (moved here from sessions2/shared.jsx in
 * story 3.6): My sessions, Session details, Refunds, Refund details, Payments and
 * Account all use them:
 * the status marks drawn at the Figma stroke weights, the way this app reads a session
 * out of the server's shapes, and the small bits of formatting the four screens
 * share. Keeping them here means the four screens cannot drift apart.
 */

import { useCallback, useState } from 'react';
import { clientApi } from '@/lib/api/client';

/* ── icons (Untitled UI, at the Figma stroke weights) ─────────────────────── */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
/* Colours as tokens. Presentation attributes, so a screen's CSS that recolours an
   icon still wins over them. */
const ink = (token) => ({ stroke: `var(${token})` });
const paint = (token) => ({ fill: `var(${token})` });
const MUTE = '--k-neutral-500';
const GREEN = '--k-green-600';
const DEEP = '--k-green-700';
const WHITE = '--k-neutral-0';

/* The copy button's two marks, and the booked and waiting clocks (story 3.5 dropped
   the rest of the old set: every account screen now draws the 12 Dec marks). */
export const Icon = {
  copy: <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.33" y="5.33" width="8.67" height="8.67" rx="2" {...S} {...ink(MUTE)} strokeWidth={1.33} /><path d="M10.67 5.33V4c0-1.1-.9-2-2-2H4a2 2 0 0 0-2 2v4.67c0 1.1.9 2 2 2h1.33" {...S} {...ink(MUTE)} strokeWidth={1.33} /></svg>,
  tick: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" {...S} {...ink(DEEP)} strokeWidth={1.6} /></svg>,
  // a refund on its way (Payments, Figma 8074:13442): an amber clock
  waiting: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--k-peach-500')} /><path d="M9 5.2V9l2.4 1.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  booked: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint(GREEN)} /><path d="M9 5.2V9l2.4 1.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
};

/**
 * The 12 Dec marks (story 3.6; Figma 8063:4171, 03-account M2 and M4). They read the
 * roles, so inside a data-k-skin="dec12" root Completed is success-text and Cancelled
 * text-error (green-ink and red-ink). No Show is a grey alert disc, the refund receipt grey.
 * Every account screen draws them (story 3.5 moved the last one, Account).
 */
export const Icon12 = {
  done: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--color-k-status-success-text')} /><path d="M5.6 9.2 7.8 11.4 12.4 6.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  cancelled: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--color-k-text-error')} /><path d="M11.4 6.6 6.6 11.4M6.6 6.6l4.8 4.8" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" /></svg>,
  missed: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--color-k-text-disabled')} /><path d="M9 5.2v4.4" fill="none" {...ink(WHITE)} strokeWidth="1.8" strokeLinecap="round" /><circle cx="9" cy="12.4" r="1" {...paint(WHITE)} /></svg>,
  booked: Icon.booked,
  // A refund on its way (Payments 3.8, Refunds 3.9; 03-account L2): the orange clock, as before.
  waiting: Icon.waiting,
  // Payments' own refund-in-progress clock (Figma 8074:13484): blue #1476CD (17 Dec fidelity).
  waitingBlue: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--k-ref-blue-600')} /><path d="M9 5.2V9l2.4 1.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  receipt: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.17 2.5v15l2.08-1.67 1.67 1.67 1.67-1.67 1.66 1.67 1.67-1.67 2.08 1.67v-15l-2.08 1.67-1.67-1.67-1.66 1.67-1.67-1.67L6.25 4.17 4.17 2.5Z" {...S} {...ink('--color-k-text-disabled')} /><path d="m7.5 10 1.67 1.67L12.5 8.33" {...S} {...ink('--color-k-text-disabled')} /></svg>,
};

/* ── reading the server's shapes ──────────────────────────────────────────── */

export const nameOf = (p) => [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim();
export const photoOf = (p) => p?.profile_picture_url || p?.cover_image_url || p?.profile_image || '';
export const initials = (n) => (n || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '·';

/** A session's start as a real Date. Times are stored IST; the browser shows them in `tz`. */
export function startOf(session) {
  if (!session?.scheduled_date) return null;
  const date = String(session.scheduled_date).slice(0, 10);
  const time = String(session.scheduled_time || '00:00:00').slice(0, 8);
  const d = new Date(`${date}T${time}+05:30`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/* A child specialist's lengths, by what the package is and who the session is with. */
const CHILD_MINUTES = {
  init: { parent: 60, child: 90, family: 120 },
  fu: { parent: 60, child: 60, family: 90 },
};

/**
 * The length a package sells, or null when its type names none (`individual`, `package_3`).
 * The same table as koott-b's utils/sessionMeetDuration, which sets the length of the
 * meeting and of the receipt.
 */
function packageMinutes(packageType) {
  const type = String(packageType || '').trim();
  const psychiatry = /^psychiatry_(15|30)(?:_package_\d+)?$/.exec(type);
  if (psychiatry) return Number(psychiatry[1]);
  if (type.startsWith('couple')) return 80;
  const child = /^cs_(?:(init)|(fu)_[^_]+)_(parent|child|family)$/.exec(type);
  return child ? CHILD_MINUTES[child[1] || child[2]][child[3]] : null;
}

/** A session's length: its package's, else 80 for a couple's session and 50 for the rest. */
export const minutesOf = (s) => packageMinutes(s?.package?.package_type)
  ?? (/couple|marital|relationship/i.test(s?.session_type || '') ? 80 : 50);

/** "Video call · 50 min", or "In-person · 50 min" — the line under the therapist's name. */
export const kindOf = (s) => `${s?.session_place === 'in_person' ? 'In-person' : 'Video call'} · ${minutesOf(s)} min`;

/**
 * The booking reference the card shows. There is no booking-code column, so this
 * is the session's own id, shortened for reading; the copy button copies the
 * whole id, which is what support can actually look up.
 */
export const refOf = (id) => (id ? String(id).split('-')[0].toUpperCase() : '');

/**
 * Where a session is held, for the upcoming-session cards (Figma 8064:25753).
 * An in-person session swaps the meeting link and Join for the office address
 * and Directions. The server sends the address as `location` (0035); with no
 * stored Maps link, Directions searches Maps for the address. With no address
 * the card still says it is in person, and there is no link at all.
 *
 *   { inPerson: false }                                   online, or booked before 0033
 *   { inPerson: true, address: '', mapsUrl: '' }          in person, no address stored
 *   { inPerson: true, address: '…', mapsUrl: 'https://…' } in person, address stored
 */
export function placeOf(session) {
  if (session?.session_place !== 'in_person') return { inPerson: false, address: '', mapsUrl: '' };
  const address = String(session?.location?.address || '').trim();
  const stored = String(session?.location?.maps_url || '').trim();
  const mapsUrl = !address ? ''
    : /^https?:\/\//i.test(stored) ? stored
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return { inPerson: true, address, mapsUrl };
}

/* ── the status mark on a session card ────────────────────────────────────── */

export function statusOf(session) {
  const s = String(session?.status || '').toLowerCase();
  if (s === 'completed') return { label: 'Completed', icon: Icon12.done, tone: 'done' };
  if (s === 'cancelled' || s === 'canceled') return { label: 'Cancelled', icon: Icon12.cancelled, tone: 'cancelled' };
  // Figma 8063:4171 writes "No Show" (story 3.6, copy list).
  if (s === 'no_show' || s === 'no-show' || s === 'noshow' || s === 'missed') return { label: 'No Show', icon: Icon12.missed, tone: 'missed' };
  if (s === 'rescheduled') return { label: 'Rescheduled', icon: Icon12.booked, tone: 'booked' };
  return { label: 'Booked', icon: Icon12.booked, tone: 'booked' };
}

/* ── a copy button that shows a tick for a moment ─────────────────────────── */

export function CopyButton({ value, label }) {
  const [done, setDone] = useState(false);
  const copy = useCallback(async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch { /* no clipboard permission — the value is still on screen */ }
  }, [value]);
  return (
    <button type="button" onClick={copy} aria-label={done ? 'Copied' : label}>
      {done ? Icon.tick : Icon.copy}
    </button>
  );
}

/* ── add to calendar: the server's .ics, or the server's Google link ──────── */

/**
 * The two calendar actions behind every "Add to calendar" (story 3.7; Session details'
 * and Account's ⋮ menu, SessionMenu, run them): `ics()` downloads the
 * server-built file, `google()` opens the server-built link. `busy` is '' | 'ics' |
 * 'google'; `error` says what failed. `onDone` runs after an action has done its job.
 */
export function useCalendarActions(sessionId, onDone) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const ics = useCallback(async (e) => {
    e?.stopPropagation?.();
    if (!sessionId || busy) return;
    setBusy('ics'); setError('');
    try {
      await clientApi.downloadSessionIcs(sessionId);
      onDone?.();
    } catch (err) {
      setError(err?.message || 'Could not download the calendar file. Try again.');
    } finally { setBusy(''); }
  }, [sessionId, busy, onDone]);

  const google = useCallback(async (e) => {
    e?.stopPropagation?.();
    if (!sessionId || busy) return;
    setBusy('google'); setError('');
    // Opened now, inside the tap, so a popup blocker lets it through; it is pointed at
    // the link once the server has built it, and closed again if that fails.
    const tab = typeof window !== 'undefined' ? window.open('', '_blank') : null;
    try {
      const r = await clientApi.getSessionCalendarLink(sessionId);
      const link = r?.data?.google;
      if (!link) throw new Error('That session has no calendar link yet.');
      if (tab) { tab.opener = null; tab.location.href = link; } else window.location.href = link;
      onDone?.();
    } catch (err) {
      tab?.close();
      setError(err?.message || 'Could not open Google Calendar. Try again.');
    } finally { setBusy(''); }
  }, [sessionId, busy, onDone]);

  return { ics, google, busy, error };
}
