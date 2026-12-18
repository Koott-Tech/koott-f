'use client';

/**
 * CardCarousel (sections, story 7.2): "People often start here" (Figma
 * 10312:10496): a heading, then illustrated cards (picture, title, line; the
 * whole card one link) in a row that snaps card by card, and a dot per card.
 * The row scrolls by touch, and by the arrow keys once focused. Where the row
 * is wider than the screen from 768 up (no frame draws a laptop), a previous
 * and a next button sit by the heading; they are buttons, so Tab, Enter and
 * Space work them. The dots only show where the row is (Figma's 8 px dots are
 * too small to be tap targets, WCAG 2.5.8), as ReviewsRow's.
 *
 *   <CardCarousel title="…" items={[{ title, body, image, tone, href }]} />
 *   tone: lime, blue or pink (the card's colour)
 *
 * Drawn nothing without items.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import styles from './CardCarousel.module.css';

export function CardCarousel({ id = 'carousel', title, items = [] }) {
  const rail = useRef(null);
  const [active, setActive] = useState(0);
  const [edges, setEdges] = useState({ start: true, end: false, scrolls: true });

  const measure = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const cards = [...el.children];
    const left = el.scrollLeft;
    const max = el.scrollWidth - el.clientWidth;
    let best = 0;
    cards.forEach((c, i) => {
      if (Math.abs(c.offsetLeft - cards[0].offsetLeft - left) < Math.abs(cards[best].offsetLeft - cards[0].offsetLeft - left)) best = i;
    });
    // At the end of the row the last card cannot reach the left edge: its dot is the current one.
    if (max > 1 && left >= max - 2) best = cards.length - 1;
    setActive(best);
    setEdges({ start: left <= 1, end: left >= max - 2, scrolls: max > 1 });
  }, []);

  useEffect(() => {
    const el = rail.current;
    if (!el) return undefined;
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => { el.removeEventListener('scroll', measure); ro?.disconnect(); };
  }, [measure]);

  const step = (dir) => {
    const el = rail.current;
    const card = el?.children?.[0];
    if (!el || !card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: dir * (card.getBoundingClientRect().width + gap), behavior: 'smooth' });
  };

  if (!items.length) return null;
  const titleId = `${id}-title`;

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>{title}</h2>
        {edges.scrolls && items.length > 1 ? (
          <div className={styles.arrows}>
            <button type="button" className={styles.arrow} onClick={() => step(-1)} disabled={edges.start} aria-label="Previous">
              <img src="/design/concerns/chevron-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18, transform: 'scaleX(-1)' }} />
            </button>
            <button type="button" className={styles.arrow} onClick={() => step(1)} disabled={edges.end} aria-label="Next">
              <img src="/design/concerns/chevron-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
            </button>
          </div>
        ) : null}
      </div>
      {/* The row is focusable so the arrow keys scroll it (a scrollable region needs keyboard access). */}
      <ul ref={rail} className={styles.rail} tabIndex={0} aria-label={title}>
        {items.map((c) => (
          <li key={c.href} className={`${styles.card} ${styles[c.tone] || ''}`}>
            <Link href={c.href} className={styles.link}>
              <img className={styles.art} src={c.image} alt="" width={280} height={220} style={{ width: 280, height: 220 }} loading="lazy" />
              <span className={styles.body}>
                <span className={styles.cardTitle}>{c.title}</span>
                {c.body ? <span className={styles.line}>{c.body}</span> : null}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {items.length > 1 && edges.scrolls ? (
        <div className={styles.dots} aria-hidden="true">
          {items.map((c, i) => <span key={`dot-${c.href}`} className={styles.dot} data-current={i === active ? '' : undefined} />)}
        </div>
      ) : null}
    </section>
  );
}

export default CardCarousel;
