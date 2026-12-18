'use client';

/**
 * AdvisorCarousel (sections, story 6.1): About's "Expert advisory board"
 * (Figma 10183:13960): white cards (photo, name, role, a one-line focus with
 * "Show more", credential chips) in a row that snaps card by card, then the
 * pager dots and the previous / next buttons. The row scrolls by touch, and by
 * the arrow keys once focused; the buttons work by Tab, Enter and Space.
 * "Show more" opens the advisor's full bio under the card's lines.
 *
 *   <AdvisorCarousel title="Expert advisory board" people={[{ name, role, focus, chips, photo, bio }]} />
 *
 * The photo is decoration beside the name (alt=""). Drawn nothing without people.
 */
import { useId, useState } from 'react';
import { Icon } from '@/components/primitives/Icon';
import { useSnapRail } from '@/lib/useSnapRail';
import styles from './AdvisorCarousel.module.css';

function AdvisorCard({ person }) {
  const [open, setOpen] = useState(false);
  const bioId = useId();
  return (
    <li className={styles.card}>
      <span className={styles.photo}>
        {person.photo ? <img src={person.photo} alt="" loading="lazy" width={282} height={250} style={{ width: '100%', height: 250 }} /> : null}
      </span>
      <div className={styles.body}>
        <h3 className={styles.name}>{person.name}</h3>
        {person.role ? <p className={styles.role}>{person.role}</p> : null}
        {person.focus || person.bio ? (
          <div className={styles.focusRow}>
            {person.focus ? <p className={styles.focus}>{person.focus}</p> : null}
            {person.bio ? (
              <button type="button" className={styles.more} aria-expanded={open} aria-controls={bioId} onClick={() => setOpen((o) => !o)}>
                {open ? 'Show less' : 'Show more'}
              </button>
            ) : null}
          </div>
        ) : null}
        {person.bio ? <p id={bioId} className={styles.bio} hidden={!open}>{person.bio}</p> : null}
        {person.chips?.length ? (
          <ul className={styles.chips}>
            {person.chips.map((c) => <li key={c} className={styles.chip}>{c}</li>)}
          </ul>
        ) : null}
      </div>
    </li>
  );
}

export function AdvisorCarousel({ id = 'advisors', title, people = [] }) {
  const { rail, active, atStart, atEnd, scrolls, step } = useSnapRail();
  if (!people.length) return null;
  const titleId = `${id}-title`;
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.title}>{title}</h2>
      <ul ref={rail} className={styles.rail} tabIndex={0} aria-label={title}>
        {people.map((p) => <AdvisorCard key={p.name} person={p} />)}
      </ul>
      {people.length > 1 ? (
        <div className={styles.controls} data-scrolls={scrolls ? '' : undefined}>
          <div className={styles.dots} aria-hidden="true">
            {people.map((p, i) => <span key={`dot-${p.name}`} className={styles.dot} data-current={i === active ? '' : undefined} />)}
          </div>
          <div className={styles.arrows}>
            <button type="button" className={styles.arrow} onClick={() => step(-1)} disabled={atStart} aria-label="Previous">
              <Icon name="chevron-left" size={20} tone="current" />
            </button>
            <button type="button" className={styles.arrow} onClick={() => step(1)} disabled={atEnd} aria-label="Next">
              <Icon name="chevron-right" size={20} tone="current" />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default AdvisorCarousel;
