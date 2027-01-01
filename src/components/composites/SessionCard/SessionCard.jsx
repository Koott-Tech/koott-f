'use client';

import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/primitives/Avatar';
import { Stars } from '@/components/primitives/Stars';
import { SizedIcon } from './SizedIcon';
import { IST, sessionClock } from '@/lib/sessionClock';
import '@/styles/session-tokens.css';
import styles from './SessionCard.module.css';

/* Small icons at the Figma stroke weights; colours are roles (12 Dec inside a dec12 root). */
const SVG = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' };
const CLOCK = <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6" {...SVG} /><path d="M8 4.67V8l2 1.33" {...SVG} /></svg>;
const COPY = <svg viewBox="0 0 16 16" aria-hidden="true"><rect x="5.33" y="5.33" width="8.67" height="8.67" rx="2" {...SVG} strokeWidth={1.33} /><path d="M10.67 5.33V4c0-1.1-.9-2-2-2H4a2 2 0 0 0-2 2v4.67c0 1.1.9 2 2 2h1.33" {...SVG} strokeWidth={1.33} /></svg>;
const TICK = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7" {...SVG} strokeWidth={1.6} /></svg>;
const PIN = <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 14.67c2.67-2.67 5.33-5.06 5.33-8a5.33 5.33 0 1 0-10.66 0c0 2.94 2.66 5.33 5.33 8Z" {...SVG} strokeWidth={1.4} /><circle cx="8" cy="6.67" r="2" {...SVG} strokeWidth={1.4} /></svg>;
const NAVIGATE = <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M12.4 1.6L8.3 12.3L6.3 7.7L1.7 5.7L12.4 1.6Z" {...SVG} strokeWidth={1.4} /></svg>;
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

const DAY = 24 * 60 * 60 * 1000;
const parts = (at, options) => Object.fromEntries(
  new Intl.DateTimeFormat('en-US', { timeZone: IST, ...options }).formatToParts(at).map((x) => [x.type, x.value]),
);
const dayKey = (at) => { const p = parts(at, { year: 'numeric', month: '2-digit', day: '2-digit' }); return `${p.year}-${p.month}-${p.day}`; };

/** "Fri, 1 Jan" in India: the day as every session card writes it. */
export function sessionDate(at) {
  if (!at) return '';
  const p = parts(at, { weekday: 'short', day: 'numeric', month: 'short' });
  return `${p.weekday}, ${p.day} ${p.month}`;
}

/** "Fri, 1 Jan, 7:00 PM" in India; "Today, 7:00 PM" on the day itself and "Tomorrow, …" the day
    before it, unless `relative` is false.
    With `clientTimeZone`, a client whose own clock reads another time sees "7:00 PM IST". */
export function sessionWhen(at, { relative = true, now = Date.now(), clientTimeZone } = {}) {
  if (!at) return '';
  const p = parts(at, { hour: 'numeric', minute: '2-digit', hour12: true });
  const key = dayKey(at);
  const near = key === dayKey(new Date(now)) ? 'Today' : key === dayKey(new Date(now + DAY)) ? 'Tomorrow' : '';
  const day = (relative && near) || sessionDate(at);
  const abroad = clientTimeZone && Boolean(sessionClock(at, clientTimeZone)?.other);
  return `${day}, ${p.hour}:${p.minute} ${p.dayPeriod}${abroad ? ' IST' : ''}`;
}

/** The two clocks: India's first with its IST chip, then the client's own when it differs. */
export function SessionTime({ startsAt, clientTimeZone }) {
  const clock = sessionClock(startsAt, clientTimeZone);
  if (!clock) return null;
  return (
    <span className={styles.clock} data-session-clock="">
      <span className={styles.time}>{sessionWhen(startsAt)}</span>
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

/** The chip a past session carries; `tone` 'good' is the green one, anything else grey. */
export function SessionChip({ label, tone }) {
  return <span className={clsx(styles.chip, tone === 'good' && styles.chipGood)} data-session-chip="">{label}</span>;
}

/**
 * A session on the client's account screens (Figma "Sessions" 10946:9917 and the
 * frames after it, 10947:9915 the past ones; 1 Jan 2027). Two variants:
 *
 *   next: a session still ahead. Inside its last hour the green `strip` ("Starts in 40
 *   min"). The therapist (48 photo, name, role; a tap opens the session with `onOpen`) and
 *   the `menu` slot; when it is (IST first, the client's own zone after it; `was`, the time
 *   it was moved from, on a struck row of its own above it); the meeting link with copy, or
 *   the address in person, two lines at most, with Directions; the `note` slot (`noteSaved`: no line
 *   over it once it can be joined); and the foot: `primary` is the lime bar (Join session, Join now), `wait` the quiet line in its
 *   place ("Join opens at 6:50 PM", "See you on Saturday"), green with `soon`. `ready`
 *   lifts the card, its strip's dot lit (10946:10126).
 *
 *     <SessionCard variant="next" therapist={{ name, photo, role }} startsAt={date}
 *       clientTimeZone={tz} meetUrl={url} note={<SessionNote … />} menu={<SessionMenu … />}
 *       primary={{ label: 'Join session', icon: 'video-recorder', onPress }} onOpen={open} />
 *
 *   past (default): therapist, day and time, `status` as a chip, then a foot with the
 *   stars to rate (`rating`), what was refunded, or the booking reference, and Details.
 *
 *     <SessionCard therapist={{ name, photo }} status={{ label: 'Done', tone: 'good' }}
 *       startsAt={date} bookingId={id} rating={{ value: 0, onRate: (n) => … }} onViewDetails={open} />
 *
 * Every date, name, price and place is the caller's data.
 */
export function SessionCard({
  variant = 'past',
  therapist,
  status,
  startsAt,
  was,
  clientTimeZone,
  bookingId,
  rating,
  refunded,
  meetUrl,
  place,
  note,
  noteSaved = false,
  menu,
  primary,
  wait,
  strip,
  soon = false,
  ready = false,
  onOpen,
  onViewDetails,
  className,
  ...rest
}) {
  const name = therapist?.name || 'Your therapist';
  const photo = <Avatar name={name} src={therapist?.photo || undefined} size={48} decorative className={styles.photo} />;

  if (variant === 'next') {
    const inPerson = !!place?.inPerson;
    const who = (
      <>
        {photo}
        <span className={styles.whoText}>
          <span className={styles.name}>{onOpen ? <span className={styles.srOnly}>Session with </span> : null}{name}</span>
          {therapist?.role ? <span className={styles.role}>{therapist.role}</span> : null}
        </span>
        {onOpen ? <span className={styles.srOnly}>, details</span> : null}
      </>
    );
    const bar = primary ? (
      <>
        {primary.icon ? <SizedIcon name={primary.icon} size={19} /> : null}
        {primary.label}
      </>
    ) : null;
    return (
      <article className={clsx(styles.card, ready && styles.ready, className)} data-session-card="next" data-ready={ready || undefined} {...rest}>
        {strip ? <p className={styles.strip}><span className={styles.dot} aria-hidden="true" />{strip}</p> : null}
        <div className={styles.nextHead}>
          {onOpen
            ? <button type="button" className={clsx(styles.who, styles.whoButton)} onClick={onOpen}>{who}</button>
            : <div className={styles.who}>{who}</div>}
          {menu}
        </div>
        <div className={styles.rule} />
        <div className={styles.whenBlock}>
          {was ? (
            <div className={styles.whenRow}>
              <span className={styles.tile} aria-hidden="true">{CLOCK}</span>
              <s className={styles.was}><span className={styles.srOnly}>Moved from </span>{sessionWhen(was, { relative: false })}</s>
            </div>
          ) : null}
          <div className={styles.whenRow}>
            <span className={styles.tile} aria-hidden="true">{CLOCK}</span>
            <SessionTime startsAt={startsAt} clientTimeZone={clientTimeZone} />
          </div>
          {inPerson ? (
            <div className={styles.whenRow}>
              <span className={styles.tile} aria-hidden="true">{PIN}</span>
              <span className={styles.place} title={place.address || undefined}>{place.address || 'In-person session'}</span>
              {place.mapsUrl ? (
                <a className={styles.directions} href={place.mapsUrl} target="_blank" rel="noopener noreferrer">{NAVIGATE}Directions</a>
              ) : null}
            </div>
          ) : meetUrl ? (
            <div className={styles.whenRow}>
              <span className={styles.tile} aria-hidden="true">
                <img src="/design/booking4/google-meet.svg" alt="" width={20} height={16} style={{ width: 20, height: 16, objectFit: 'contain' }} />
              </span>
              <a className={styles.meet} href={meetUrl} target="_blank" rel="noopener noreferrer">{String(meetUrl).replace(/^https?:\/\//i, '')}</a>
              <Copy value={meetUrl} label="Copy the meeting link" />
            </div>
          ) : null}
        </div>
        {note ? (
          <>
            {ready && noteSaved ? null : <div className={styles.rule} />}
            {note}
          </>
        ) : null}
        {primary ? (
          <button type="button" className={styles.bar} onClick={primary.onPress}>{bar}</button>
        ) : wait ? <p className={clsx(styles.wait, soon && styles.soon)}>{wait}</p> : null}
      </article>
    );
  }

  const stars = rating ? Number(rating.value) || 0 : 0;
  return (
    <article className={clsx(styles.card, className)} data-session-card="past" {...rest}>
      <div className={styles.pastHead}>
        {photo}
        <span className={styles.whoText}>
          <span className={styles.pastName}>{name}</span>
          <span className={styles.role}>{sessionWhen(startsAt, { relative: false })}</span>
        </span>
        {status ? <SessionChip {...status} /> : null}
      </div>
      <div className={styles.rule} />
      <div className={styles.foot}>
        {rating ? (
          <Stars input size={22} label={`Rate your session with ${name}`} value={stars || undefined} onChange={rating.onRate} className={styles.stars} />
        ) : refunded ? <span className={styles.refunded}>{refunded}</span>
          : bookingId ? <span className={styles.ref}>ID {shortRef(bookingId)}</span> : <span />}
        {onViewDetails ? (
          <button type="button" className={styles.details} onClick={onViewDetails} aria-label={`Details of your session with ${name}`}>
            Details <SizedIcon name="chevron-right" size={15} />
          </button>
        ) : null}
      </div>
    </article>
  );
}

export default SessionCard;
