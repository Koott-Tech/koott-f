/**
 * KeyPoints (sections, story 6.2): a post's "Key points" (Figma 10312:11517):
 * the forest card, the lime-300 title, each point after Figma's lime dot.
 *
 *   <KeyPoints points={['Stress answers a clear demand…', '…']} />
 *
 * From koott-b 6.4's key_points only; drawn nothing without points.
 */
import styles from './KeyPoints.module.css';

export function KeyPoints({ points = [], title = 'Key points' }) {
  if (!points.length) return null;
  return (
    <aside className={styles.card} aria-labelledby="key-points-title">
      <p id="key-points-title" className={styles.title}>{title}</p>
      <ul className={styles.list}>
        {points.map((p, i) => (
          <li key={`k-${i}`} className={styles.item}>
            <img src="/design/blog/key-point.svg" alt="" width={7} height={16} style={{ width: 7, height: 16 }} />
            <span>{p}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export default KeyPoints;
