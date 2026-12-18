'use client';

/**
 * An event's page on the 12 Dec design (story 6.3 requirement 7; Figma
 * 10359:7619, states 10359:8100): the poster (or Figma's made cover), the
 * status, the title (the page's one h1), who hosts it, the date and place, the
 * registration card, "About the event" (the opening line, then the rest under
 * a fade with Show More), the host's card, the reviews (only real ones; left
 * out when there are none), and Share on X / LinkedIn.
 *
 * `event` holds display fields only (lib/events/view toEventView): never the
 * join link, which only the signed-in registration read gives the card.
 * `state` is the server's answer; the browser's clock takes over after it
 * hydrates. `preview` (the staff editor) turns registration off.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { PillLink } from '@/components/sections/PillLink';
import { EventCover } from '@/components/sections/EventCover';
import { EVENT_COPY } from '@/data/eventsPage';
import { EventRegistration } from './EventRegistration';
import { EventReviews } from './EventReviews';
import { useEventState } from './useEventState';
import styles from './EventPage.module.css';

const C = EVENT_COPY;
const CLIP_PX = 243;

function StatusPill({ state, registered }) {
  const key = state === 'upcoming' && registered ? 'registered' : state;
  return (
    <span className={clsx(styles.status, styles[`status_${key}`])} data-event-status={key}>
      {key !== 'ended' ? <span className={styles.statusDot} aria-hidden="true" /> : null}
      {C.status[key]}
    </span>
  );
}

function Block({ block }) {
  if (block.type === 'h3') return <h3 className={styles.aboutH3}>{block.text}</h3>;
  if (block.type === 'steps') {
    return (
      <ol className={styles.steps}>
        {block.items.map((it, i) => (
          <li key={`${i}-${it.title}`} className={styles.step}>
            <span className={styles.stepN} aria-hidden="true">{i + 1}</span>
            <span className={styles.stepText}>
              {it.title ? <span className={styles.stepTitle}>{it.title}</span> : null}
              {it.text ? <span className={styles.stepBody}>{it.text}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    );
  }
  return <p className={styles.aboutP}>{block.text}</p>;
}

/** The blocks after the opening paragraph, clipped under a fade until Show More. */
function MoreBlocks({ blocks }) {
  const box = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(true);
  useEffect(() => {
    const el = box.current;
    if (el) setLong(el.scrollHeight > CLIP_PX + 1);
  }, [blocks]);
  if (!blocks.length) return null;
  const clipped = long && !open;
  return (
    <>
      <div ref={box} id="event-about-more" className={clsx(styles.more, clipped && styles.clipped)} data-clipped={clipped ? '' : undefined}>
        {blocks.map((b, i) => <Block key={`${b.type}-${i}`} block={b} />)}
      </div>
      {long ? (
        <button type="button" className={styles.showMore} aria-expanded={open} aria-controls="event-about-more" onClick={() => setOpen((v) => !v)}>
          {open ? C.showLess : C.showMore}
        </button>
      ) : null}
    </>
  );
}

function shareLinks(url, title) {
  const u = encodeURIComponent(url);
  return {
    x: `https://twitter.com/intent/tweet?url=${u}&text=${encodeURIComponent(title)}`,
    linkedIn: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
  };
}

export function EventDetail({ event, state: initialState, reviews = [], url, preview = false }) {
  const state = useEventState(event, initialState);
  const [registered, setRegistered] = useState(false);
  const onRegisteredChange = useCallback((v) => setRegistered(v), []);
  const cancelled = state === 'cancelled';
  const [lead, ...rest] = event.blocks?.[0]?.type === 'p' ? event.blocks : [null, ...(event.blocks || [])];
  const intro = event.summary || null;
  const share = shareLinks(url, event.title);
  const hostName = event.host?.name || null;

  return (
    <article className={styles.page} data-event-state={state}>
      <div className={styles.head}>
        <div className={clsx(styles.coverWrap, cancelled && styles.greyed)}>
          {event.poster
            ? <img className={styles.poster} src={event.poster} alt="" fetchPriority="high" />
            : <EventCover title={event.title} tone="cream" art="love" online={event.online !== false} />}
          {state === 'live' ? <span className={clsx(styles.coverBadge, styles.coverLive)}><span className={styles.statusDot} aria-hidden="true" />{C.status.live}</span> : null}
          {state === 'ended' ? <span className={clsx(styles.coverBadge, styles.coverEnded)}>{C.endedBadge}</span> : null}
        </div>
        <div className={styles.titleBlock}>
          <div className={styles.statusRow}>
            <StatusPill state={state} registered={registered} />
            {state !== 'upcoming' || registered ? (
              <span className={styles.onlineTag}>
                <img src="/design/events/google-meet.svg" alt="" width={16} height={13.166} style={{ width: 16, height: 13.166 }} />
                {C.online}
              </span>
            ) : null}
          </div>
          <h1 className={clsx(styles.title, cancelled && styles.struck)}>{event.title}</h1>
          <p className={styles.hostedBy}>
            {event.host?.photo
              ? <img className={styles.hostAvatar} src={event.host.photo} alt="" width={24} height={24} style={{ width: 24, height: 24 }} />
              : <img src="/design/logo/clover.svg" alt="" width={24} height={24} style={{ width: 24, height: 24 }} />}
            <span>{C.hostedBy(hostName || C.organiser)}</span>
          </p>
        </div>
        <div className={styles.facts}>
          <div className={styles.fact}>
            {event.month && event.day ? (
              <span className={styles.calendar} aria-hidden="true">
                <span className={styles.calMonth}>{event.month}</span>
                <span className={styles.calDay}>{event.day}</span>
              </span>
            ) : null}
            <span className={styles.factText}>
              <span className={styles.factMain}>{event.date || event.whenText}</span>
              {event.time ? <span className={styles.factSub}>{event.time}</span> : null}
            </span>
          </div>
          <span className={styles.factRule} aria-hidden="true" />
          <div className={styles.fact}>
            <span className={styles.meetBadge} aria-hidden="true">
              <img src="/design/events/google-meet.svg" alt="" width={26} height={21.394} style={{ width: 26, height: 21.394 }} />
            </span>
            <span className={styles.factText}>
              <span className={styles.factMain}>{C.online}</span>
              <span className={styles.factSub}>{event.place || C.place}</span>
            </span>
          </div>
        </div>
        <EventRegistration event={event} state={state} preview={preview} onRegisteredChange={onRegisteredChange} />
      </div>

      {intro || lead || rest.length ? (
        <section id="about" className={styles.about} aria-labelledby="event-about-title">
          <h2 id="event-about-title" className={styles.h2}>{C.aboutTitle}</h2>
          {intro ? <p className={styles.lead}>{intro}</p> : null}
          {lead ? <Block block={lead} /> : null}
          <MoreBlocks blocks={rest} />
        </section>
      ) : null}

      {hostName ? (
        <section className={styles.hostSection} aria-labelledby="event-host-title">
          <h2 id="event-host-title" className={styles.h2Tight}>{C.hostTitle}</h2>
          <div className={styles.hostCard}>
            <div className={styles.hostTop}>
              {event.host.photo ? (
                <span className={styles.photoRing}>
                  <img src={event.host.photo} alt="" width={76} height={76} style={{ width: 76, height: 76 }} />
                </span>
              ) : null}
              <span className={styles.hostName}>
                {event.host.credential ? <span className={styles.credential}>{event.host.credential}</span> : null}
                <span className={styles.hostTitleName}>{hostName}</span>
                {event.host.role ? <span className={styles.hostRole}>{event.host.role}</span> : null}
              </span>
            </div>
            <span className={styles.hostRule} aria-hidden="true" />
            <p className={styles.organiser}>
              <img src="/design/logo/clover.svg" alt="" width={20} height={20} style={{ width: 20, height: 20 }} />
              {C.organiser}
            </p>
          </div>
        </section>
      ) : null}

      <EventReviews reviews={reviews} title={C.reviewsTitle} />

      <section className={styles.share} aria-labelledby="event-share-title">
        <h2 id="event-share-title" className={styles.shareTitle}>{C.shareTitle}</h2>
        <div className={styles.shareRow}>
          <PillLink tone="outline" size="lg" href={share.x} external>{C.shareX}</PillLink>
          <PillLink tone="outline" size="lg" href={share.linkedIn} external>{C.shareLinkedIn}</PillLink>
        </div>
      </section>
    </article>
  );
}

export default EventDetail;
