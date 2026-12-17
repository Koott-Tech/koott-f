/**
 * PlanGrid (sections, story 7.1): "Affordable Online Therapy Plans" (Figma
 * 10346:8598): the plans as rows on lime, the first on forest; each with its
 * name, its line and "Starting from ₹<from>" (the data's own figure, as the
 * condition pages showed it). Two across from 768.
 *
 *   <PlanGrid title="…" subtitle="…" items={[{ name, body, from: 749 }]} />
 *
 * A plan without `from` shows no price. Drawn nothing without items.
 */
import clsx from 'clsx';
import styles from './PlanGrid.module.css';

export function PlanGrid({ title, subtitle, items = [] }) {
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
