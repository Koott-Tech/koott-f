/**
 * ServiceTiles (sections, D6.4a): "Our Mental Health Services" on the
 * Locations hub (Figma 10457:8175): a centred heading and line on the warm
 * band, then white tiles two to a row, each a 48 px shape tile and the
 * service's name.
 *
 *   <ServiceTiles title="…" subtitle="…" items={[{ label, tile, href }]} />
 *
 * A tile with `href` is a link (its page is live); one without is plain text,
 * so no tile leads to a page that is not built yet. Draws nothing without items.
 */
import Link from 'next/link';
import { ShapeTile } from '../ExpertCards';
import styles from './ServiceTiles.module.css';

export function ServiceTiles({ title, subtitle, items = [] }) {
  const tiles = (items || []).filter((i) => i?.label);
  if (!tiles.length) return null;
  return (
    <section className={styles.section} aria-labelledby="service-tiles-title">
      <div className={styles.head}>
        <h2 id="service-tiles-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.tiles}>
        {tiles.map((t) => {
          const inner = (
            <>
              <ShapeTile tile={t.tile} size={48} />
              <span className={styles.label}>{t.label}</span>
            </>
          );
          return (
            <li key={t.label}>
              {t.href ? <Link href={t.href} className={styles.tile}>{inner}</Link> : <div className={styles.tile}>{inner}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default ServiceTiles;
