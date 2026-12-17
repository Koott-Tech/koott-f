/**
 * StatTiles (sections, story 7.1): the page's figures in a 2×2 of soft tiles
 * (Figma 10346:7646 "Outcomes"): lime, violet, violet, lime. Four across from 768.
 *
 *   <StatTiles items={[{ value: '9/10', label: 'Clients feel understood from first session.' }]} />
 *
 * Drawn nothing without items.
 */
import styles from './StatTiles.module.css';

const TONES = ['lime', 'violet', 'violet', 'lime'];

export function StatTiles({ items = [], 'aria-label': ariaLabel = 'Koott in numbers' }) {
  if (!items.length) return null;
  return (
    <section className={styles.section} aria-label={ariaLabel}>
      <ul className={styles.grid}>
        {items.map((it, i) => (
          <li key={`${it.value}-${i}`} className={`${styles.tile} ${styles[TONES[i % TONES.length]]}`}>
            <p className={styles.value}>{it.value}</p>
            <p className={styles.label}>{it.label}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default StatTiles;
