/**
 * TopicRow (sections, story 7.2): a concern as a row card, the Concerns hub's
 * "Browse by topic" (Figma 10312:10519; also Blog's topics, 6.2): the label,
 * a coloured shape and a chevron, the whole card one link. TopicGroup is a
 * group's heading over its rows.
 *
 *   <TopicRow href="/anxiety-treatment" label="Anxiety and stress" shape="ring" colour="lime" />
 *   <TopicGroup title="Feelings" rows={[{ slug, label, shape, colour, href }]} />
 *
 * Shapes: ring, half, star, circle (Figma's SVGs in public/design/concerns/shapes,
 * one per colour: lime, blue, orange, violet, pink, amber, pinklight, purple) and
 * pill (amber or blue, drawn in CSS). An unknown pair draws no shape. A group
 * with no rows is not drawn.
 *
 * `look="tile"` is the Blog hub's row (Figma 10312:11095, story 6.2): no card,
 * the shape on its 64 px tinted tile before the label (18/24 semibold), then the
 * chevron. Its tiles are Figma's (public/design/blog/topic-<shape>-<colour>.svg:
 * ring lime, half blue, star violet, circle pink; the amber pill on cream in CSS).
 *
 *   <TopicGroup look="tile" title="Browse by topic" rows={[…]} />
 */
import Link from 'next/link';
import styles from './TopicRow.module.css';

/** The shape/colour pairs Figma draws (each a file in public/design/concerns/shapes). */
export const TOPIC_SHAPES = {
  ring: ['lime', 'pinklight', 'blue', 'orange'],
  half: ['blue', 'amber', 'purple', 'violet'],
  star: ['orange', 'lime', 'amber'],
  circle: ['violet', 'pink', 'pinklight', 'lime'],
  pill: ['amber', 'blue'],
};

export function TopicShape({ shape, colour }) {
  if (!TOPIC_SHAPES[shape]?.includes(colour)) return null;
  if (shape === 'pill') return <span className={`${styles.pill} ${styles[`pill-${colour}`]}`} aria-hidden="true" />;
  const half = shape === 'half';
  return (
    <span className={styles.shape} aria-hidden="true">
      <img
        src={`/design/concerns/shapes/${shape}-${colour}.svg`}
        alt=""
        width={24}
        height={half ? 12 : 24}
        style={{ width: 24, height: half ? 12 : 24 }}
      />
    </span>
  );
}

/** The Blog hub's tiles (each a Figma file; the pill is CSS). */
export const TOPIC_TILES = {
  ring: ['lime'], half: ['blue'], star: ['violet'], circle: ['pink'], pill: ['amber'],
};

export function TopicTile({ shape, colour }) {
  if (!TOPIC_TILES[shape]?.includes(colour)) return <span className={styles.tile} aria-hidden="true" />;
  if (shape === 'pill') return <span className={`${styles.tile} ${styles.tilePill}`} aria-hidden="true"><span /></span>;
  return (
    <img
      className={styles.tile}
      src={`/design/blog/topic-${shape}-${colour}.svg`}
      alt=""
      width={64}
      height={64}
      style={{ width: 64, height: 64 }}
    />
  );
}

export function TopicRow({ href, label, shape, colour, look }) {
  if (look === 'tile') {
    return (
      <Link href={href} className={styles.tileRow}>
        <TopicTile shape={shape} colour={colour} />
        <span className={styles.tileLabel}>{label}</span>
        <img className={styles.chevron} src="/design/concerns/chevron-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
      </Link>
    );
  }
  return (
    <Link href={href} className={styles.row}>
      <span className={styles.label}>{label}</span>
      <TopicShape shape={shape} colour={colour} />
      <img className={styles.chevron} src="/design/concerns/chevron-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
    </Link>
  );
}

export function TopicGroup({ id, title, rows = [], headingLevel = 3, look, children }) {
  if (!rows.length) return null;
  const H = `h${headingLevel}`;
  const headingId = id ? `topic-${id}` : undefined;
  const tile = look === 'tile';
  return (
    <section className={tile ? styles.tileGroup : styles.group} aria-labelledby={headingId}>
      {title ? <H id={headingId} className={tile ? styles.tileTitle : styles.title}>{title}</H> : null}
      <ul className={tile ? styles.tileList : styles.list}>
        {rows.map((r) => (
          <li key={`${r.slug}-${r.href}`}><TopicRow {...r} look={look} /></li>
        ))}
      </ul>
      {children}
    </section>
  );
}

export default TopicRow;
