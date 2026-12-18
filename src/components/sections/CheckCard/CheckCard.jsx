/**
 * CheckCard (sections, D6.4b): "Who Should Take Individual Therapy?" on the
 * service template (Figma 10455:8157): a centred heading and line on the warm
 * band, then a white card listing the lines, each after a lime tick.
 *
 *   <CheckCard title="…" subtitle="…" items={['If you often feel anxious, stressed or low', …]} />
 *
 * The ticks are decoration. Draws nothing without items.
 */
import Image from 'next/image';
import styles from './CheckCard.module.css';

export function CheckCard({ title, subtitle, items = [] }) {
  const lines = (items || []).filter((l) => typeof l === 'string' && l.trim());
  if (!lines.length) return null;
  return (
    <section className={styles.section} aria-labelledby="check-card-title">
      <div className={styles.head}>
        <h2 id="check-card-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.card}>
        {lines.map((l) => (
          <li key={l} className={styles.row}>
            <span className={styles.tick} aria-hidden="true">
              <Image src="/design/hubs/check.svg" alt="" width={12} height={12} style={{ width: 12, height: 12 }} unoptimized />
            </span>
            <span className={styles.text}>{l}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default CheckCard;
