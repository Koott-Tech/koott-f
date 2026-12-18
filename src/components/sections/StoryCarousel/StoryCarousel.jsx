'use client';

/**
 * StoryCarousel (sections, story 6.1): About's "Our story" (Figma 10183:14601):
 * the label, the headline ("What if" in violet, the question in lime), then a
 * stack of photo cards (the "2019" sticker on top, floating gently) that moves card by card,
 * with previous / next buttons and a pager ("1 / 3").
 *
 *   <StoryCarousel label="Our story" lead="…" whatIf="What if" rest="…" year="2019"
 *                  slides={[{ title, body, photo }]} />
 *
 * The cards are a row that snaps (touch, or the arrow keys once focused); the
 * tilted cards behind it are a still drawing (aria-hidden). A slide with no
 * photo shows Figma's lime-100 tile. The pager follows the slides there are
 * (Figma's "1 / 5" counts five; held, Q19). Drawn nothing without slides.
 */
import clsx from 'clsx';
import { Icon } from '@/components/primitives/Icon';
import { useSnapRail } from '@/lib/useSnapRail';
import { FloatAccent } from '../FloatAccent';
import styles from './StoryCarousel.module.css';

function Polaroid({ slide, className, eager = false }) {
  return (
    <div className={clsx(styles.polaroid, className)}>
      <span className={styles.photo}>
        {slide.photo ? <img src={slide.photo} alt="" loading={eager ? 'eager' : 'lazy'} width={264} height={236} style={{ width: '100%', height: 236 }} /> : null}
      </span>
      <span className={styles.caption}>
        <span className={styles.capTitle}>{slide.title}</span>
        <span className={styles.capBody}>{slide.body}</span>
      </span>
    </div>
  );
}

export function StoryCarousel({ id = 'story', label, lead, whatIf, rest, year, slides = [] }) {
  const { rail, active, atStart, atEnd, step } = useSnapRail();
  if (!slides.length) return null;
  const titleId = `${id}-title`;
  // The cards behind are the first card's size with a blank (lime) photo and no words showing.
  const behind = { ...slides[0], photo: null };
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <div className={styles.statement}>
        <p className={styles.label}><span className={styles.labelDot} aria-hidden="true" />{label}</p>
        <h2 id={titleId} className={styles.headline}>
          {lead} <span className={styles.whatIf}>{whatIf}</span> <span className={styles.question}>{rest}</span>
        </h2>
      </div>
      <div className={styles.stack}>
        <div className={styles.deck} aria-hidden="true">
          <Polaroid slide={behind} className={styles.backRight} />
          <Polaroid slide={behind} className={styles.backLeft} />
        </div>
        <ul ref={rail} className={styles.rail} tabIndex={0} aria-label={label}>
          {slides.map((s, i) => (
            <li key={s.title} className={styles.slide}>
              <Polaroid slide={s} eager={i === 0} />
            </li>
          ))}
        </ul>
        <FloatAccent index={2} className={styles.stickerAt}>
          <span className={styles.sticker} aria-hidden="true">{year}</span>
        </FloatAccent>
      </div>
      {slides.length > 1 ? (
        <div className={styles.controls}>
          <button type="button" className={styles.arrow} onClick={() => step(-1)} disabled={atStart} aria-label="Previous">
            <Icon name="chevron-left" size={20} tone="current" />
          </button>
          <div className={styles.pager}>
            <span className={styles.dots} aria-hidden="true">
              {slides.map((s, i) => <span key={`d-${s.title}`} className={styles.dot} data-current={i === active ? '' : undefined} />)}
            </span>
            <span className={styles.count} aria-live="polite">{`${active + 1} / ${slides.length}`}</span>
          </div>
          <button type="button" className={clsx(styles.arrow, styles.next)} onClick={() => step(1)} disabled={atEnd} aria-label="Next">
            <Icon name="chevron-right" size={20} tone="current" />
          </button>
        </div>
      ) : null}
    </section>
  );
}

export default StoryCarousel;
