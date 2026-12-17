'use client';

/**
 * ReviewsRow (sections, story 7.1): the reviews (Figma 10346:8635 "Stories",
 * 10369:7964): an eyebrow, the heading, the quote cards in a row that snaps
 * card by card (lime, violet, cream in turn), and a dot per card under it.
 * The row scrolls by touch and by the arrow keys once focused; the dots only
 * show where it is (Figma's 8 px dots, 16 px apart, are too small to be tap
 * targets, WCAG 2.5.8, so they are not buttons).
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
      // At the end of the row the last card cannot reach the left edge: its dot is the current one.
      if (left >= el.scrollWidth - el.clientWidth - 2) best = cards.length - 1;
      setActive(best);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  if (!items.length) return null;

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
        <div className={styles.dots} aria-hidden="true">
          {items.map((r, i) => (
            <span key={`dot-${i}`} className={styles.dot} data-current={i === active ? '' : undefined} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default ReviewsRow;
