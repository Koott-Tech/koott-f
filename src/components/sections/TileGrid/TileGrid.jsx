/**
 * TileGrid (sections, story 7.1): short cards two across, in the city
 * frames' tile colours (Dubai's Individual / Couples / Teens / Family,
 * 10367:7658): a title and its line. Figma's photos are not in the data, so
 * the tiles carry the words only.
 *
 *   <TileGrid items={[{ title: 'Individual', body: 'Therapy for me' }]} />
 */
import styles from './TileGrid.module.css';

const TONES = ['lime', 'cream', 'violet', 'sky'];

export function TileGrid({ items = [] }) {
  if (!items.length) return null;
  return (
    <ul className={styles.grid}>
      {items.map((t, i) => (
        <li key={`${t.title}-${i}`} className={`${styles.tile} ${styles[TONES[i % TONES.length]]}`}>
          <h3 className={styles.title}>{t.title}</h3>
          {t.body ? <p className={styles.body}>{t.body}</p> : null}
        </li>
      ))}
    </ul>
  );
}

export default TileGrid;
