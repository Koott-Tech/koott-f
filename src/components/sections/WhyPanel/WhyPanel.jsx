/**
 * WhyPanel (sections, D6.4a): "Why Choose Koott?" on the Experts hub (Figma
 * 10456:8361): a warm panel with the centred heading, its line and the
 * ornament, then the reasons, each a round white icon tile and a bold line.
 *
 *   <WhyPanel title="…" subtitle="…" items={[{ icon: 'shield-tick', label: '…' }]} />
 *
 * `icon` is one of the hub icons in public/design/hubs (why-<icon>.svg).
 * Draws nothing without items.
 */
import Image from 'next/image';
import styles from './WhyPanel.module.css';

export function WhyPanel({ title, subtitle, items = [] }) {
  const rows = (items || []).filter((i) => i?.label);
  if (!rows.length) return null;
  return (
    <section className={styles.section} aria-labelledby="why-panel-title">
      <div className={styles.panel}>
        <div className={styles.head}>
          <h2 id="why-panel-title" className={styles.title}>{title}</h2>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
          <Image src="/design/trust/ornament.png" alt="" width={123} height={19} style={{ width: 123.345, height: 18.935 }} />
        </div>
        <ul className={styles.points}>
          {rows.map((r) => (
            <li key={r.label} className={styles.point}>
              <span className={styles.icon} aria-hidden="true">
                <Image src={`/design/hubs/why-${r.icon}.svg`} alt="" width={20} height={20} style={{ width: 20, height: 20 }} unoptimized />
              </span>
              <span className={styles.label}>{r.label}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default WhyPanel;
