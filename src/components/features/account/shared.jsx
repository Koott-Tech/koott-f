'use client';

/**
 * The pieces the account screens share (moved here from sessions2/shared.jsx in
 * story 3.6): My sessions, Session details, Refunds, Refund details, Payments and
 * Account all use them:
 * the icons drawn at the Figma stroke weights, the way this app reads a session
 * out of the server's shapes, and the small bits of formatting the four screens
 * share. Keeping them here means the four screens cannot drift apart.
 */

import { useCallback, useState } from 'react';
import { clientApi } from '@/lib/api/client';

/* ── icons (Untitled UI, at the Figma stroke weights) ─────────────────────── */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
/* Colours as tokens (story 3.6). The primitives, not the roles, where a role takes
   another value inside the 12 Dec scope: these icons keep today's look on every
   account screen that has not moved yet (3.5, 3.7, 3.8, 3.9).
   Presentation attributes, as the hex was: a screen's CSS that recolours an icon
   (the detail heroes' white Back) still wins over them. */
const ink = (token) => ({ stroke: `var(${token})` });
const paint = (token) => ({ fill: `var(${token})` });
const INK = '--k-neutral-900';
const MUTE = '--k-neutral-500';
const FAINT = '--k-neutral-400';
const GREEN = '--k-green-600';
const DEEP = '--k-green-700';
const WHITE = '--k-neutral-0';

export const Icon = {
  back: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} {...ink(INK)} strokeWidth={2} /></svg>,
  help: <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" {...S} {...ink(INK)} strokeWidth={2} /><path d="M6.07 6a2 2 0 0 1 3.88.67c0 1.33-2 2-2 2M8 11.33h.01" {...S} {...ink(INK)} strokeWidth={2} /></svg>,
  chev: <svg viewBox="0 0 18 18" className="s2-chev" aria-hidden="true"><path d="M6.75 4.5 11.25 9l-4.5 4.5" {...S} {...ink(MUTE)} /></svg>,
  chevGreen: <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.75 4.5 11.25 9l-4.5 4.5" {...S} {...ink(GREEN)} /></svg>,
  clock: <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" {...S} {...ink(FAINT)} /><path d="M8 4.67V8l2 1.33" {...S} {...ink(FAINT)} /></svg>,
  copy: <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.33" y="5.33" width="8.67" height="8.67" rx="2" {...S} {...ink(MUTE)} strokeWidth={1.33} /><path d="M10.67 5.33V4c0-1.1-.9-2-2-2H4a2 2 0 0 0-2 2v4.67c0 1.1.9 2 2 2h1.33" {...S} {...ink(MUTE)} strokeWidth={1.33} /></svg>,
  video: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14.7 5.3 11.3 8l3.4 2.7V5.3Z" {...S} {...ink(MUTE)} strokeWidth={1.4} /><rect x="1.3" y="4" width="10" height="8" rx="2" {...S} {...ink(MUTE)} strokeWidth={1.4} /></svg>,
  // Figma "marker, pin, map" (29:9090), the in-person session's address row
  pin: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.67c2.67-2.67 5.33-5.06 5.33-8a5.33 5.33 0 1 0-10.66 0c0 2.94 2.66 5.33 5.33 8Z" {...S} {...ink(MUTE)} strokeWidth={1.4} /><circle cx="8" cy="6.67" r="2" {...S} {...ink(MUTE)} strokeWidth={1.4} /></svg>,
  tick: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" {...S} {...ink(DEEP)} strokeWidth={1.6} /></svg>,
  refresh: <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3.3 13.3A13 13 0 0 1 25.3 7l3.4 3.3M28.7 4v6.7h-6.7M28.7 18.7A13 13 0 0 1 6.7 25l-3.4-3.3M3.3 28v-6.7H10" {...S} {...ink(GREEN)} strokeWidth={2} /></svg>,
  receipt: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.17 2.5v15l2.08-1.67 1.67 1.67 1.67-1.67 1.66 1.67 1.67-1.67 2.08 1.67v-15l-2.08 1.67-1.67-1.67-1.66 1.67-1.67-1.67L6.25 4.17 4.17 2.5Z" {...S} {...ink(DEEP)} /><path d="m7.5 10 1.67 1.67L12.5 8.33" {...S} {...ink(DEEP)} /></svg>,
  invoice: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.17 2.5v15l2.08-1.67 1.67 1.67 1.67-1.67 1.66 1.67 1.67-1.67 2.08 1.67v-15l-2.08 1.67-1.67-1.67-1.66 1.67-1.67-1.67L6.25 4.17 4.17 2.5Z" {...S} {...ink(INK)} /><path d="m7.5 10 1.67 1.67L12.5 8.33" {...S} {...ink(INK)} /></svg>,
  calendarPlus: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17.5 8.33h-15M13.33 1.67V5M6.67 1.67V5M10 10.83v5M7.5 13.33h5" {...S} {...ink(INK)} /><rect x="2.5" y="3.33" width="15" height="15" rx="3" {...S} {...ink(INK)} /></svg>,
  // status marks: a solid disc with a white glyph, as the design draws them
  done: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint(DEEP)} /><path d="M5.6 9.2 7.8 11.4 12.4 6.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  cancelled: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--k-red-700')} /><path d="M11.4 6.6 6.6 11.4M6.6 6.6l4.8 4.8" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" /></svg>,
  missed: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--k-peach-500')} /><path d="M9 5.2v4.4" fill="none" {...ink(WHITE)} strokeWidth="1.8" strokeLinecap="round" /><circle cx="9" cy="12.4" r="1" {...paint(WHITE)} /></svg>,
  // a refund on its way (Payments, Figma 8074:13442): an amber clock
  waiting: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--k-peach-500')} /><path d="M9 5.2V9l2.4 1.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  booked: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint(GREEN)} /><path d="M9 5.2V9l2.4 1.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  star: (on) => (
    <svg viewBox="0 0 22 22" aria-hidden="true">
      <path
        d="M11 2.4l2.65 5.37 5.93.86-4.29 4.18 1.01 5.9L11 15.93l-5.3 2.79 1.01-5.9L2.42 8.63l5.93-.86L11 2.4Z"
        fill={on ? 'var(--k-ref-session-star)' : 'none'}
        stroke={on ? 'var(--k-ref-session-star)' : 'var(--k-neutral-300)'}
        strokeWidth="1.83"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

/**
 * The 12 Dec marks (story 3.6; Figma 8063:4171, 03-account M2 and M4). They read the
 * roles, so inside a data-k-skin="dec12" root Completed is success-text and Cancelled
 * text-error (green-ink and red-ink). No Show is a grey alert disc, the refund receipt grey.
 * My sessions uses them; Account, Session details, Payments and Refunds switch over
 * in their own stories (`statusOf(s, { look: 'dec12' })`).
 */
export const Icon12 = {
  done: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--color-k-status-success-text')} /><path d="M5.6 9.2 7.8 11.4 12.4 6.6" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  cancelled: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--color-k-text-error')} /><path d="M11.4 6.6 6.6 11.4M6.6 6.6l4.8 4.8" fill="none" {...ink(WHITE)} strokeWidth="1.7" strokeLinecap="round" /></svg>,
  missed: <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" {...paint('--color-k-text-disabled')} /><path d="M9 5.2v4.4" fill="none" {...ink(WHITE)} strokeWidth="1.8" strokeLinecap="round" /><circle cx="9" cy="12.4" r="1" {...paint(WHITE)} /></svg>,
  booked: Icon.booked,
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

/** A couple's session runs 80 minutes, everything else 50. */
export const minutesOf = (s) => (/couple|marital|relationship/i.test(s?.session_type || '') ? 80 : 50);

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

export function statusOf(session, { look } = {}) {
  const set = look === 'dec12' ? Icon12 : Icon;
  const s = String(session?.status || '').toLowerCase();
  if (s === 'completed') return { label: 'Completed', icon: set.done, tone: 'done' };
  if (s === 'cancelled' || s === 'canceled') return { label: 'Cancelled', icon: set.cancelled, tone: 'cancelled' };
  // Figma 8063:4171 writes "No Show" (story 3.6, copy list); the old screens keep "No show".
  if (s === 'no_show' || s === 'no-show' || s === 'noshow' || s === 'missed') return { label: look === 'dec12' ? 'No Show' : 'No show', icon: set.missed, tone: 'missed' };
  if (s === 'rescheduled') return { label: 'Rescheduled', icon: set.booked, tone: 'booked' };
  return { label: 'Booked', icon: set.booked, tone: 'booked' };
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

/* ── the five stars, readable or clickable ────────────────────────────────── */

export function Stars({ value = 0, onRate, big = false }) {
  return (
    <span className={`s2-stars${big ? ' is-big' : ''}`}>
      {[1, 2, 3, 4, 5].map((n) => (onRate ? (
        <button type="button" key={n} onClick={() => onRate(n)} aria-label={`${n} out of 5`}>
          {Icon.star(n <= value)}
        </button>
      ) : (
        <span key={n} style={{ display: 'flex', width: big ? 32 : 22, height: big ? 32 : 22 }}>{Icon.star(n <= value)}</span>
      )))}
    </span>
  );
}

/* ── add to calendar: the server's .ics, or the server's Google link ──────── */

/**
 * The two "Add to calendar" rows Account's "..." menu and Session details both use:
 * "Apple / Outlook (.ics)" downloads the server-built file, "Google Calendar" opens the
 * server-built link. Each row says when it is working and an error shows under them.
 *
 * `rowClassName` lets each screen draw the rows in its own style; `onDone` runs after a
 * row has done its job (Account closes its menu then).
 */
export function CalendarMenu({ sessionId, rowClassName = 's2-rowlist-row', role, icon, chevron, onDone }) {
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

  return (
    <>
      <button type="button" className={rowClassName} role={role} onClick={ics} disabled={!!busy} aria-busy={busy === 'ics'}>
        {icon}<span>{busy === 'ics' ? 'Downloading…' : 'Apple / Outlook (.ics)'}</span>{chevron}
      </button>
      <button type="button" className={rowClassName} role={role} onClick={google} disabled={!!busy} aria-busy={busy === 'google'}>
        {icon}<span>{busy === 'google' ? 'Opening…' : 'Google Calendar'}</span>{chevron}
      </button>
      {error && <span role="alert" className="s2-error">{error}</span>}
    </>
  );
}
