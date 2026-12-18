/**
 * ShapeCardGrid (sections, story 7.1): white cards on the warm band, each led
 * by one of Figma's four shapes in turn (circle, star, half, pill): "Why Koott"
 * (10346:8553), the Mind / Emotions / Energy / Life cards (10347:7573) and the
 * types (10347:7857). Two across from 768.
 *
 *   <ShapeCardGrid title="…" subtitle="…" items={[{ title, body }]} />
 *   <ShapeCardGrid items={…} aria-label="…" />      no heading: the band follows the text above it
 *   <ShapeCardGrid … float />                       story 6.1 (About's "What you can count on"): the
 *                                                   shapes float (FloatAccent: the star turns, the rest bob)
 *   <ShapeCardGrid … look="careers" />              story 6.3 (Careers v2 "Where you could fit", 10312:10105):
 *                                                   the band white into warm, lifted cards (24 / 22, shadow sm),
 *                                                   titles 20/26, lines 14/21, Figma's circle, violet half
 *                                                   and amber star in turn; three across from 1024
 *
 * Drawn nothing without items.
 */
import clsx from 'clsx';
import { FloatAccent } from '../FloatAccent';
import styles from './ShapeCardGrid.module.css';

const SHAPES = ['circle', 'star', 'half', 'pill'];
/** Careers v2's three shapes (/design/careers: the half in violet, the star in amber). */
const CAREERS_SHAPES = ['circle', 'half-violet', 'star-amber'];
const SHAPE_SRC = {
  'half-violet': '/design/careers/shape-half-violet.svg',
  'star-amber': '/design/careers/shape-star-amber.svg',
};

export function ShapeIcon({ shape = 'circle' }) {
  if (shape === 'pill') return <span className={styles.pill} aria-hidden="true" />;
  return (
    <span className={styles.shape} aria-hidden="true">
      <img src={SHAPE_SRC[shape] || `/design/service/shape-${shape}.svg`} alt="" className={shape.startsWith('half') ? styles.half : undefined} />
    </span>
  );
}

export function ShapeCardGrid({ title, subtitle, items = [], 'aria-label': ariaLabel, float = false, look }) {
  if (!items.length) return null;
  const id = title ? `shape-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}` : undefined;
  const careers = look === 'careers';
  const shapes = careers ? CAREERS_SHAPES : SHAPES;
  return (
    <section className={clsx(styles.section, !title && styles.untitled, careers && styles.careers)} aria-labelledby={id} aria-label={title ? undefined : ariaLabel}>
      {title ? (
        <div className={styles.head}>
          <h2 id={id} className={styles.title}>{title}</h2>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </div>
      ) : null}
      <ul className={styles.list}>
        {items.map((it, i) => (
          <li key={`${it.title}-${i}`} className={styles.card}>
            {float ? (
              <FloatAccent kind={shapes[i % shapes.length] === 'star' ? 'turn' : 'bob'} index={i}>
                <ShapeIcon shape={shapes[i % shapes.length]} />
              </FloatAccent>
            ) : <ShapeIcon shape={shapes[i % shapes.length]} />}
            <div className={styles.text}>
              <h3 className={styles.cardTitle}>{it.title}</h3>
              {it.body ? <p className={styles.body}>{it.body}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ShapeCardGrid;
