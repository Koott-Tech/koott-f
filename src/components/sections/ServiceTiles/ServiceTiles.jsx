/**
 * ServiceTiles (sections, D6.4a): "Our Mental Health Services" on the
 * Locations hub (Figma 10457:8175): a centred heading and line on the warm
 * band, then white tiles two to a row, each a 48 px shape tile and the
 * service's name.
 *
 *   <ServiceTiles title="…" subtitle="…" items={[{ label, tile, href }]} />
 *
 * A tile with `href` is a link (its page is live); one without is plain text,
 * so no tile leads to a page that is not built yet; `disabled: true` marks such a
 * tile (a link with no page yet, D11.16): muted and aria-disabled. Draws nothing without items.
 *
 * `look="feature"` (D6.4b, the service template's "What is …?", Figma
 * 10455:8134): on white, the line under the heading is the section's text, and
 * the tiles take Figma's tints in turn (lime, violet, cream, blue) with the
 * shape on a white tile and the 18 px label. `id` sets the section's anchor.
 */
import clsx from 'clsx';
import Link from 'next/link';
import { ShapeTile } from '../ExpertCards';
import styles from './ServiceTiles.module.css';

const TINTS = ['lime', 'violet', 'cream', 'blue'];

export function ServiceTiles({ title, subtitle, items = [], look, id }) {
  const tiles = (items || []).filter((i) => i?.label);
  if (!tiles.length) return null;
  const feature = look === 'feature';
  const headId = feature ? 'feature-tiles-title' : 'service-tiles-title';
  return (
    <section className={clsx(styles.section, feature && styles.feature)} aria-labelledby={headId} id={id}>
      <div className={styles.head}>
        <h2 id={headId} className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <ul className={styles.tiles}>
        {tiles.map((t, i) => {
          const tint = feature ? styles[TINTS[i % TINTS.length]] : null;
          const inner = (
            <>
              <ShapeTile tile={t.tile} size={48} tone={feature ? 'white' : undefined} />
              <span className={styles.label}>{t.label}</span>
            </>
          );
          return (
            <li key={t.label}>
              {t.href
                ? <Link href={t.href} className={clsx(styles.tile, tint)}>{inner}</Link>
                : <div className={clsx(styles.tile, tint, t.disabled && styles.disabled)} aria-disabled={t.disabled ? 'true' : undefined}>{inner}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default ServiceTiles;
