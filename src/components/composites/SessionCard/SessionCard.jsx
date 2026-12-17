'use client';

import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { Stars } from '@/components/primitives/Stars';
import { StatusPill } from '@/components/primitives/StatusPill';
import { sessionClock, sessionDay } from '@/lib/sessionClock';
import styles from './SessionCard.module.css';

/* Small icons at the Figma stroke weights; colours are roles (12 Dec inside a dec12 root). */
const SVG = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const CLOCK = <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" {...SVG} /><path d="M8 4.67V8l2 1.33" {...SVG} /></svg>;
const COPY = <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.33" y="5.33" width="8.67" height="8.67" rx="2" {...SVG} strokeWidth={1.33} /><path d="M10.67 5.33V4c0-1.1-.9-2-2-2H4a2 2 0 0 0-2 2v4.67c0 1.1.9 2 2 2h1.33" {...SVG} strokeWidth={1.33} /></svg>;
const TICK = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" {...SVG} strokeWidth={1.6} /></svg>;
const PIN = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.67c2.67-2.67 5.33-5.06 5.33-8a5.33 5.33 0 1 0-10.66 0c0 2.94 2.66 5.33 5.33 8Z" {...SVG} strokeWidth={1.4} /><circle cx="8" cy="6.67" r="2" {...SVG} strokeWidth={1.4} /></svg>;
/* The compact card's day (Figma 8059:5010, calendar-check) and the refunded receipt
   (8059:5142, receipt-check, solid), as drawn (17 Dec fidelity). */
const CALENDAR = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14 6.66667H2M14 8.33333V5.86667C14 4.74656 14 4.18651 13.782 3.75869C13.5903 3.38236 13.2843 3.0764 12.908 2.88465C12.4802 2.66667 11.9201 2.66667 10.8 2.66667H5.2C4.0799 2.66667 3.51984 2.66667 3.09202 2.88465C2.71569 3.0764 2.40973 3.38236 2.21799 3.75869C2 4.18651 2 4.74656 2 5.86667V11.4667C2 12.5868 2 13.1468 2.21799 13.5746C2.40973 13.951 2.71569 14.2569 3.09202 14.4487C3.51984 14.6667 4.0799 14.6667 5.2 14.6667H8M10.6667 1.33333V4M5.33333 1.33333V4M9.66667 12.6667L11 14L14 11" {...SVG} /></svg>;
const RECEIPT = <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M6.56903 1.5H11.431C12.0347 1.49999 12.533 1.49998 12.9389 1.53315C13.3604 1.56759 13.748 1.64151 14.112 1.82698C14.6765 2.1146 15.1354 2.57354 15.423 3.13803C15.6085 3.50203 15.6824 3.88956 15.7169 4.31113C15.75 4.71702 15.75 5.21529 15.75 5.81901V15.75C15.75 16.0321 15.5917 16.2903 15.3403 16.4183C15.089 16.5463 14.787 16.5225 14.5589 16.3566L12.9592 15.1931L11.531 16.3357C11.2671 16.5468 10.8947 16.5553 10.6214 16.3566L9 15.1774L7.37863 16.3566C7.10533 16.5553 6.73286 16.5468 6.46898 16.3357L5.04083 15.1931L3.44113 16.3566C3.21299 16.5225 2.91105 16.5463 2.65967 16.4183C2.40829 16.2903 2.25 16.0321 2.25 15.75V5.81901C2.24999 5.2153 2.24998 4.71702 2.28315 4.31113C2.31759 3.88956 2.39151 3.50203 2.57698 3.13803C2.8646 2.57354 3.32354 2.1146 3.88803 1.82698C4.25203 1.64151 4.63956 1.56759 5.06113 1.53315C5.46702 1.49998 5.96531 1.49999 6.56903 1.5ZM12.1553 6.53033C12.4482 6.23744 12.4482 5.76256 12.1553 5.46967C11.8624 5.17678 11.3876 5.17678 11.0947 5.46967L8.25 8.31434L7.28033 7.34467C6.98744 7.05178 6.51256 7.05178 6.21967 7.34467C5.92678 7.63756 5.92678 8.11244 6.21967 8.40533L7.71967 9.90533C8.01256 10.1982 8.48744 10.1982 8.78033 9.90533L12.1553 6.53033Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd" /></svg>;

/** The booking reference a card shows: the id's first block, upper case (support copies the whole id). */
export const shortRef = (id) => (id ? String(id).split('-')[0].toUpperCase() : '');

/** A 16 px copy button that shows a tick for a moment (MoneyCard, story 3.8, uses it too). */
export function Copy({ value, label }) {
  const [done, setDone] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setDone(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setDone(false), 1600);
    } catch { /* no clipboard permission: the value is still on screen */ }
  }, [value]);
  return (
    <button type="button" className={clsx(styles.copy, done && styles.copied)} onClick={copy} aria-label={done ? 'Copied' : label}>
      {done ? TICK : COPY}
    </button>
  );
}

function Who({ therapist, size, line, lineClass, children }) {
  const name = therapist?.name || 'Your therapist';
  return (
    <div className={size === 48 ? styles.nextHead : styles.who}>
      <Avatar name={name} src={therapist?.photo || undefined} size={size} decorative />
      <span className={styles.whoText}>
        <span className={size === 48 ? styles.nextName : styles.name}>{name}</span>
        {line ? <span className={lineClass}>{line}</span> : null}
      </span>
      {children}
    </div>
  );
}

/** The two clocks: India's first with its IST badge, then the client's own when it differs.
    `zoneTone="accent"` draws the badges violet, as Session details' frame does (10229:16642). */
export function SessionTime({ startsAt, clientTimeZone, zoneTone }) {
  const clock = sessionClock(startsAt, clientTimeZone);
  if (!clock) return null;
  const zone = clsx(styles.zone, zoneTone === 'accent' && styles.zoneAccent);
  return (
    <span className={styles.clock} data-session-clock="">
      <span className={styles.time}>{clock.ist}</span>
      <span className={zone}>{clock.zone}</span>
      {clock.other ? (
        <>
          <span className={styles.time}>or {clock.other.time}</span>
          <span className={zone}>{clock.other.zone}</span>
        </>
      ) : null}
    </span>
  );
}

/**
 * A session on the client's account screens (story 3.6; Figma 8063:4171 and
 * 8064:26300; EXPERIENCE › Composites › SessionCard). Two variants:
 *
 *   compact (default): therapist, kind, status in words with its mark, the India
 *   day and time, the booking reference with copy, then a footer that shows the
 *   rating stars (`rating`), what was refunded (`refunded`), or nothing; the
 *   View Details rail at the foot.
 *
 *     <SessionCard therapist={{ name, photo }} kind="Video call · 50 min"
 *       status={{ label: 'Completed', icon }} startsAt={date} bookingId={id}
 *       rating={{ value: 0, onRate: (n) => … }} onViewDetails={open} />
 *
 *   next: the session the client goes to next, drawn in full: a 48 photo, the
 *   therapist's role, a `menu` slot at the right of the head (the ⋮ menu, 5.2),
 *   the two clocks (IST first; the client's own zone after, only when it is not
 *   IST), the meeting link with copy (or the address when in person), a `note`
 *   slot (SessionNote), the primary bar (Join Session / Directions) and View Details.
 *
 *     <SessionCard variant="next" therapist={{ name, photo, role }} startsAt={date}
 *       clientTimeZone={tz} meetUrl={url} note={<SessionNote … />}
 *       primary={{ label: 'Join Session', onPress, isDisabled }} onViewDetails={open} />
 *
 * Colours are roles: inside a data-k-skin="dec12" root the primary bar is the lime
 * gradient with the forest label, and the status marks passed in decide their own.
 * `zoneTone="accent"` (next only) draws the time-zone badges violet (Session details,
 * 10229:16642); Account and My sessions keep the lime badge their frames draw.
 */
export function SessionCard({
  variant = 'compact',
  therapist,
  kind,
  status,
  startsAt,
  clientTimeZone,
  bookingId,
  rating,
  refunded,
  meetUrl,
  place,
  note,
  menu,
  primary,
  zoneTone,
  onViewDetails,
  detailsLabel = 'View Details',
  className,
  ...rest
}) {
  const details = onViewDetails ? (
    <Button kind="quiet" fullWidth className={styles.rail} onPress={onViewDetails}>{detailsLabel}</Button>
  ) : null;

  if (variant === 'next') {
    const inPerson = !!place?.inPerson;
    return (
      <article className={clsx(styles.card, styles.next, className)} data-session-card="next" {...rest}>
        <Who therapist={therapist} size={48} line={therapist?.role} lineClass={styles.role}>
          {menu ? <span className={styles.menu}>{menu}</span> : null}
        </Who>
        <div className={styles.rule} />
        <div className={styles.whenBlock}>
          <div className={styles.whenRow}>
            <span className={styles.tile} aria-hidden="true">{CLOCK}</span>
            <SessionTime startsAt={startsAt} clientTimeZone={clientTimeZone} zoneTone={zoneTone} />
          </div>
          {inPerson ? (
            <div className={styles.whenRow}>
              <span className={styles.tile} aria-hidden="true">{PIN}</span>
              <span className={styles.place} title={place.address || undefined}>{place.address || 'In-person session'}</span>
            </div>
          ) : meetUrl ? (
            <div className={styles.whenRow}>
              <span className={styles.tile} aria-hidden="true">
                <img src="/design/account/meet.png" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
              </span>
              <a className={styles.meet} href={meetUrl} target="_blank" rel="noopener noreferrer">{meetUrl}</a>
              <Copy value={meetUrl} label="Copy the meeting link" />
            </div>
          ) : null}
        </div>
        {note ? (
          <>
            <div className={styles.rule} />
            {note}
          </>
        ) : null}
        {primary ? (
          <Button
            kind="primary"
            fullWidth
            className={styles.bar}
            href={primary.href}
            target={primary.href ? '_blank' : undefined}
            rel={primary.href ? 'noopener noreferrer' : undefined}
            onPress={primary.onPress}
            isDisabled={primary.isDisabled}
          >
            {primary.label}
          </Button>
        ) : null}
        {details}
      </article>
    );
  }

  const stars = rating ? Number(rating.value) || 0 : 0;
  const foot = rating ? (
    <div className={styles.foot}>
      <span className={styles.footLabel}>{stars ? 'Your rating' : 'Rate session'}</span>
      <Stars input size={22} label="Rate this session" value={stars || undefined} onChange={rating.onRate} className={styles.stars} />
    </div>
  ) : refunded ? (
    <div className={styles.foot}>
      <span className={styles.refunded}>{RECEIPT}{refunded}</span>
    </div>
  ) : null;

  return (
    <article className={clsx(styles.card, className)} data-session-card="compact" {...rest}>
      <div className={styles.top}>
        <Who therapist={therapist} size={44} line={kind} lineClass={styles.kind}>
          {status ? (
            <StatusPill tone="info" className={styles.status}>{status.icon}{status.label}</StatusPill>
          ) : null}
        </Who>
        <div className={styles.meta}>
          <span className={styles.when}>{CALENDAR}{sessionDay(startsAt)}</span>
          {bookingId ? (
            <span className={styles.id}>
              <span className={styles.idK}>ID:</span>
              <span className={styles.idV}>{shortRef(bookingId)}</span>
              <Copy value={String(bookingId)} label="Copy the booking id" />
            </span>
          ) : null}
        </div>
      </div>
      {foot ? <div className={styles.rule} /> : null}
      {foot}
      {details}
    </article>
  );
}

export default SessionCard;
