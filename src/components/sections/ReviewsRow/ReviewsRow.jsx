'use client';

/**
 * ReviewsRow (sections, story 7.1): the reviews (Figma 10346:8635 "Stories",
 * 10369:7964): an eyebrow, the heading, the quote cards in a row that snaps
 * card by card (lime, violet, cream in turn), and a dot per card under it.
 * The row scrolls by touch, by the arrow keys once focused, and by the dots
 * (buttons: "Show review 2 of 5").
 *
 *   <ReviewsRow eyebrow="Reviews" title="…" items={[{ quote, who }]} />
 *
 * Drawn nothing without items.
 */
import { useEffect, useRef, useState } from 'react';
import styles from './ReviewsRow.module.css';

const TONES = ['lime', 'violet', 'cream'];

export function ReviewsRow({ eyebrow, title, items = [] }) {
  const rail = useRef(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = rail.current;
    if (!el) return undefined;
    const onScroll = () => {
      const cards = [...el.children];
      const left = el.scrollLeft;
      let best = 0;
      cards.forEach((c, i) => { if (Math.abs(c.offsetLeft - el.offsetLeft - left) < Math.abs(cards[best].offsetLeft - el.offsetLeft - left)) best = i; });
      setActive(best);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  if (!items.length) return null;
  const go = (i) => {
    const el = rail.current;
    const card = el?.children[i];
    if (!el || !card) return;
    el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 24, behavior: 'smooth' });
    setActive(i);
  };

  return (
    <section className={styles.section} aria-labelledby="reviews-title">
      <div className={styles.head}>
        {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
        <h2 id="reviews-title" className={styles.title}>{title}</h2>
      </div>
      <ul ref={rail} className={styles.rail} tabIndex={0} aria-label={title || 'Reviews'}>
        {items.map((r, i) => (
          <li key={`${r.who}-${i}`} className={`${styles.card} ${styles[TONES[i % TONES.length]]}`}>
            <figure className={styles.figure}>
              <span className={styles.mark} aria-hidden="true">“</span>
              <blockquote className={styles.quote}>{r.quote}</blockquote>
              {r.who ? <figcaption className={styles.who}>{r.who}</figcaption> : null}
            </figure>
          </li>
        ))}
      </ul>
      {items.length > 1 ? (
        <div className={styles.dots}>
          {items.map((r, i) => (
            <button
              key={`dot-${i}`}
              type="button"
              className={styles.dot}
              aria-label={`Show review ${i + 1} of ${items.length}`}
              aria-current={i === active ? 'true' : undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default ReviewsRow;
