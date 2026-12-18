'use client';

/**
 * "Loved by Malayalees worldwide" on an event's page (story 6.3; Figma
 * 10383:32123): koott-b's curated reviews (GET /public/reviews, initials
 * only) as cards in a row that snaps card by card, with a dot per card.
 * Real reviews only: with none, the section is left out (conductor 18 Dec;
 * held question). "2 weeks ago" is worked out in the browser, after it
 * hydrates, as Home does.
 *
 *   <EventReviews title={['Loved by Malayalees', 'worldwide']} reviews={[{ id, quote, initials, rating, concern, sessions, reviewedOn }]} />
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import clsx from 'clsx';
import { Stars } from '@/components/primitives/Stars';
import { relativeDate } from '@/lib/relativeDate';
import styles from './EventPage.module.css';

const metaOf = (r) => [
  r.concern || null,
  Number.isFinite(r.sessions) && r.sessions > 0 ? `${r.sessions} ${r.sessions === 1 ? 'session' : 'sessions'}` : null,
].filter(Boolean).join(' · ');

const noop = () => () => {};

export function EventReviews({ reviews = [], title = [] }) {
  const rail = useRef(null);
  const [active, setActive] = useState(0);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  useEffect(() => {
    const el = rail.current;
    if (!el) return undefined;
    const onScroll = () => {
      const cards = [...el.children];
      if (!cards.length) return;
      let best = 0;
      cards.forEach((c, i) => {
        if (Math.abs(c.offsetLeft - el.offsetLeft - el.scrollLeft) < Math.abs(cards[best].offsetLeft - el.offsetLeft - el.scrollLeft)) best = i;
      });
      if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 2) best = cards.length - 1;
      setActive(best);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);
  if (!reviews.length) return null;
  return (
    <section className={styles.reviewsWrap} aria-labelledby="event-reviews-title">
      <div className={styles.reviews}>
        <h2 id="event-reviews-title" className={styles.reviewsTitle}>
          {title.map((line) => <span key={line}>{line}</span>)}
        </h2>
        <div ref={rail} className={styles.rail} tabIndex={0} role="region" aria-label={title.join(' ')}>
          {reviews.map((r) => {
            const when = hydrated ? relativeDate(r.reviewedOn) : null;
            const meta = metaOf(r);
            return (
              <article key={r.id} className={styles.review}>
                <span className={styles.reviewTop}>
                  {r.rating ? <Stars value={r.rating} showValue={false} className={styles.reviewStars} /> : null}
                  {when ? <span className={styles.reviewWhen}>{when}</span> : null}
                </span>
                <p className={styles.reviewText}>{r.quote}</p>
                <span className={styles.reviewBy}>
                  {r.initials ? <span className={styles.reviewInitial} aria-hidden="true">{r.initials.replace(/[^A-Z]/g, '').slice(0, 2)}</span> : null}
                  <span className={styles.reviewWho}>
                    {r.initials ? <span className={styles.reviewName}>{r.initials}</span> : null}
                    {meta ? <span className={styles.reviewMeta}>{meta}</span> : null}
                  </span>
                </span>
              </article>
            );
          })}
        </div>
        {reviews.length > 1 ? (
          <span className={styles.dots} aria-hidden="true">
            {reviews.map((r, i) => <span key={r.id} className={clsx(styles.dotNav, i === active && styles.dotOn)} />)}
          </span>
        ) : null}
      </div>
    </section>
  );
}

export default EventReviews;
