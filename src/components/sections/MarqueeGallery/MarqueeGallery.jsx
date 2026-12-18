/**
 * MarqueeGallery (sections, story 6.1): About's "Gallery / shape rows"
 * (Figma 10183:13885): two rows of photos and shapes drifting sideways, the
 * first to the left, the second to the right, with a soft fade at each edge.
 *
 *   <MarqueeGallery label="Photos from Koott" rows={[{ width, items: [{ kind, shape, src, x, y, w, h }] }]} />
 *   kind: photo (a picture, cut to its shape), tile (a lime-100 shape), accent (the lime circle)
 *   shape: blob, star, flower (the picture's own outline), pill, arch, rounded, wide, circle
 *
 * Each row is one set drawn four times (three of them hidden from assistive
 * tech) on a CSS transform loop (motion.css `km-loop-marquee`, 48 s and 56 s a
 * set), paused while the pointer is over it or it has focus (it can take focus,
 * so a keyboard can pause it). With reduced motion it stands still (the one
 * loop rule in motion.css). The pictures are decoration: alt="".
 * A server component: no JavaScript.
 */
import clsx from 'clsx';
import styles from './MarqueeGallery.module.css';

const COPIES = 4;
const DURATIONS = [48, 56];

function Item({ item }) {
  const box = { left: item.x, top: item.y, width: item.w, height: item.h };
  if (item.kind === 'photo') {
    return (
      <span className={clsx(styles.item, styles[item.shape])} style={box}>
        <img src={item.src} alt="" loading="eager" width={item.w} height={item.h} style={{ width: item.w, height: item.h }} />
      </span>
    );
  }
  return <span className={clsx(styles.item, styles[item.kind], styles[item.shape])} style={box} />;
}

export function MarqueeGallery({ label, rows = [] }) {
  if (!rows.length) return null;
  return (
    <section className={styles.gallery} aria-label={label} tabIndex={0}>
      {rows.map((row, r) => (
        <div key={`row-${r}`} className={clsx(styles.row, r % 2 && styles.right)}>
          <div
            className={clsx(styles.track, 'km-loop-marquee')}
            style={{ '--km-marquee-distance': row.width, animationDuration: `${DURATIONS[r % DURATIONS.length]}s` }}
          >
            {Array.from({ length: COPIES }, (_, c) => (
              <div key={`set-${c}`} className={styles.set} style={{ width: row.width }} aria-hidden={c > 0 ? 'true' : undefined}>
                {row.items.map((item, i) => <Item key={`i-${i}`} item={item} />)}
              </div>
            ))}
          </div>
        </div>
      ))}
      <span className={clsx(styles.fade, styles.fadeLeft)} aria-hidden="true" />
      <span className={clsx(styles.fade, styles.fadeRight)} aria-hidden="true" />
    </section>
  );
}

export default MarqueeGallery;
