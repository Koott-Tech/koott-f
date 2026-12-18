/**
 * PlanGrid (sections, story 7.1): "Affordable Online Therapy Plans" (Figma
 * 10346:8598): the plans as rows on lime, the first on forest; each with its
 * name, its line and "Starting from ₹<from>" (the data's own figure, as the
 * condition pages showed it). Two across from 768.
 *
 *   <PlanGrid title="…" subtitle="…" items={[{ name, body, from: 749 }]} />
 *
 * A plan without `from` shows no price. Drawn nothing without items.
 *
 * Story 8.2 (Pricing): `cards` draws the plans as 3.10's PlanCard instead, in a
 * grid (one across, two from 768, three from 1024), each card its cell's height
 * with its button at the bottom; no band, and no heading unless `title` is given
 * (Pricing's h1 is PageHead's). Each entry is PlanCard's props plus a `key`.
 *
 *   <PlanGrid cards={[{ key: 'wellbeing', name: 'Wellbeing', price: 6999, … }]} />
 */
import clsx from 'clsx';
import { PlanCard } from '@/components/composites/PlanCard';
import styles from './PlanGrid.module.css';

function PlanCards({ title, subtitle, cards }) {
  if (!cards.length) return null;
  const list = (
    <ul className={styles.cards}>
      {cards.map(({ key, ...card }) => (
        <li key={key} className={styles.cell}><PlanCard {...card} fill /></li>
      ))}
    </ul>
  );
  if (!title) return list;
  return (
    <section className={styles.cardSection} aria-labelledby="plans-title">
      <div className={styles.head}>
        <h2 id="plans-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      {list}
    </section>
  );
}

export function PlanGrid({ title, subtitle, items = [], cards }) {
  if (cards) return <PlanCards title={title} subtitle={subtitle} cards={cards} />;
  if (!items.length) return null;
  return (
    <section className={styles.section} aria-labelledby="plans-title">
      <div className={styles.head}>
        <h2 id="plans-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.list}>
        {items.map((p, i) => (
          <li key={`${p.name}-${i}`} className={clsx(styles.plan, i === 0 && styles.dark)}>
            <div className={styles.text}>
              <h3 className={styles.name}>{p.name}</h3>
              {p.body ? <p className={styles.body}>{p.body}</p> : null}
            </div>
            {p.from != null && p.from !== '' ? (
              <p className={styles.price}>
                <span className={styles.from}>Starting from</span>
                <span className={styles.amount}>₹{p.from}</span>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default PlanGrid;
