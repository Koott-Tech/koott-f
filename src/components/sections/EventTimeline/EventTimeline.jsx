/**
 * EventTimeline (sections, story 6.3): the events listing's dated column
 * (Figma Events 10358:7677): a rail with a dot per day (the first filled), the
 * day ("Sat, 12 Apr" and "Saturday") and that day's event cards.
 *
 *   <EventTimeline days={[{ key, dayMonth, weekday, events: [card, …] }]} labels={{ moreInfo, details, place }} />
 *
 * EventCard (Figma 10358:7686, 10358:7733): white, 28 round, 8 in; the
 * event's poster (or Figma's made cover, EventCover, when it has none), the
 * time in olive (or `status`, e.g. "Cancelled"), the title, who hosts it
 * (their photo, or the Koott mark and "Events by Koott"), the place with the
 * Google Meet mark, "More info" and "Details", both to the event page.
 *
 * A card: { slug, title, poster, cover: { tone, art }, time, status, host: { name, photo } | null, place, href }.
 */
import Link from 'next/link';
import clsx from 'clsx';
import { EventCover } from '../EventCover';
import styles from './EventTimeline.module.css';

export function EventCard({ event, labels, headingLevel = 3 }) {
  const H = `h${headingLevel}`;
  const href = event.href;
  return (
    <article className={clsx(styles.card, event.cancelled && styles.cancelled)} data-event-card={event.slug}>
      {event.poster ? (
        <div className={styles.posterWrap}>
          <img className={styles.poster} src={event.poster} alt="" loading="lazy" />
        </div>
      ) : (
        <EventCover title={event.title} tone={event.cover?.tone} art={event.cover?.art} online={event.online !== false} />
      )}
      <div className={styles.body}>
        {event.status || event.time ? <p className={styles.time}>{event.status || event.time}</p> : null}
        <H className={styles.title}>{event.title}</H>
        <div className={styles.meta}>
          <p className={styles.metaRow}>
            {event.host?.photo
              ? <img className={styles.avatar} src={event.host.photo} alt="" width={20} height={20} style={{ width: 20, height: 20 }} />
              : <img className={styles.mark} src="/design/logo/clover.svg" alt="" width={20} height={20} style={{ width: 20, height: 20 }} />}
            <span>{event.host?.name ? `${labels.by} ${event.host.name}` : labels.organiser}</span>
          </p>
          <p className={styles.metaRow}>
            <img className={styles.meet} src="/design/events/google-meet.svg" alt="" width={20} height={16.457} style={{ width: 20, height: 16.457 }} />
            <span>{event.place || labels.place}</span>
          </p>
        </div>
        <div className={styles.footer}>
          <Link href={`${href}#about`} className={styles.more} aria-label={`${labels.moreInfo}: ${event.title}`}>{labels.moreInfo}</Link>
          <Link href={href} className={styles.details} aria-label={`${labels.details}: ${event.title}`}>{labels.details}</Link>
        </div>
      </div>
    </article>
  );
}

export function EventTimeline({ days = [], labels, className }) {
  if (!days.length) return null;
  return (
    <ol className={clsx(styles.timeline, className)}>
      {days.map((d, i) => (
        <li key={d.key} className={styles.day}>
          <span className={styles.rail} aria-hidden="true">
            <span className={clsx(styles.dot, i === 0 && styles.first)} />
            <span className={styles.line} />
          </span>
          <div className={styles.column}>
            <p className={styles.date}>
              <span className={styles.dayMonth}>{d.dayMonth}</span>
              {d.weekday ? <span className={styles.weekday}>{d.weekday}</span> : null}
            </p>
            {d.events.map((e) => <EventCard key={e.slug} event={e} labels={labels} />)}
          </div>
        </li>
      ))}
    </ol>
  );
}

export default EventTimeline;
