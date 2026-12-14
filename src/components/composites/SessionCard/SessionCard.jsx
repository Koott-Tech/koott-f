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
const RECEIPT = <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.17 2.5v15l2.08-1.67 1.67 1.67 1.67-1.67 1.66 1.67 1.67-1.67 2.08 1.67v-15l-2.08 1.67-1.67-1.67-1.66 1.67-1.67-1.67L6.25 4.17 4.17 2.5Z" {...SVG} /><path d="m7.5 10 1.67 1.67L12.5 8.33" {...SVG} /></svg>;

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

/** The two clocks: India's first with its IST badge, then the client's own when it differs. */
export function SessionTime({ startsAt, clientTimeZone }) {
  const clock = sessionClock(startsAt, clientTimeZone);
  if (!clock) return null;
  return (
    <span className={styles.clock} data-session-clock="">
      <span className={styles.time}>{clock.ist}</span>
      <span className={styles.zone}>{clock.zone}</span>
      {clock.other ? (
        <>
          <span className={styles.time}>or {clock.other.time}</span>
          <span className={styles.zone}>{clock.other.zone}</span>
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
            <SessionTime startsAt={startsAt} clientTimeZone={clientTimeZone} />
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
          <span className={styles.when}>{CLOCK}{sessionDay(startsAt)}</span>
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
