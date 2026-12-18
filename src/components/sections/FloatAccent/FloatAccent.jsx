/**
 * FloatAccent (sections, story 6.1; X2-b's floating shapes): moves a small
 * decoration gently while the page is open: `bob` lifts it 4 px and back
 * (4 to 6 s a cycle, by `index` so neighbours do not move together), `turn`
 * turns it once every 24 s (the star). With reduced motion it stands still.
 *
 *   <FloatAccent index={1}><ShapeIcon shape="star" /></FloatAccent>
 *   <FloatAccent kind="turn"><ShapeIcon shape="star" /></FloatAccent>
 *
 * Decoration only: it adds no text and no role. A server component (CSS only).
 */
import clsx from 'clsx';
import styles from './FloatAccent.module.css';

/** Seconds per bob, by index (4 to 6 s), and the stagger between neighbours. */
const BOB_S = [4.8, 5.6, 4.2, 6];
const STAGGER_S = 0.6;

export function FloatAccent({ kind = 'bob', index = 0, className, children }) {
  const style = kind === 'bob'
    ? { animationDuration: `${BOB_S[index % BOB_S.length]}s`, animationDelay: `${-index * STAGGER_S}s` }
    : undefined;
  return <span className={clsx(styles.float, styles[kind], className)} style={style}>{children}</span>;
}

export default FloatAccent;
