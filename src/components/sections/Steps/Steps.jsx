/**
 * Steps (sections, story 7.1): "How Online Counselling Works at Koott" (Figma
 * 10346:8490): the heading and its line, the "how to book" video still, then
 * the steps as cards in a row that scrolls sideways on a phone (four across
 * from 1024). Each card has Figma's picture for its place (faces, a week,
 * a still), a "STEP n" label, the title and the line.
 *
 *   <Steps title="…" subtitle="…" video={{ src, title }} steps={[{ title, body }]} />
 *
 * D6.4a (the marketing hubs' "How It Works", Figma 10456:8287, 10457:8213):
 * `visuals` names each card's picture in order, from 'shapes' (three shape
 * tiles), 'faces', 'days' and 'still' (default ['faces', 'days', 'still'],
 * the condition pages'); `tone="warm"` is the Experts hub's warm band and
 * `tone="hub"` the Locations hub's white one (72 px above and below, the 28 px heading).
 *
 * The pictures are decoration (hidden from assistive tech). Drawn nothing
 * without steps.
 */
import Image from 'next/image';
import clsx from 'clsx';
import { VideoCard } from '../VideoCard';
import styles from './Steps.module.css';

const FACES = [
  { src: '/design/service/face-1.webp', cls: 'faceA' },
  { src: '/design/service/face-2.webp', cls: 'faceB' },
  { src: '/design/service/face-3.webp', cls: 'faceD' },
  { src: '/design/service/face-4.webp', cls: 'faceC' },
  { src: '/design/service/face-5.webp', cls: 'faceE' },
];
const DAYS = [['Mon', '16'], ['Tue', '17'], ['Wed', '18'], ['Thu', '19']];

const SHAPES = [
  { src: '/design/hubs/step-star.svg', size: 52 },
  { src: '/design/hubs/step-ring.svg', size: 62 },
  { src: '/design/hubs/step-half.svg', size: 52 },
];

export const DEFAULT_VISUALS = ['faces', 'days', 'still'];

function Visual({ kind }) {
  if (kind === 'shapes') {
    return (
      <div className={styles.visual} aria-hidden="true">
        <div className={styles.shapes}>
          {SHAPES.map((t) => (
            <Image key={t.src} src={t.src} alt="" width={t.size} height={t.size} style={{ width: t.size, height: t.size }} unoptimized />
          ))}
        </div>
      </div>
    );
  }
  if (kind === 'faces') {
    return (
      <div className={styles.visual} aria-hidden="true">
        <div className={styles.faces}>
          {FACES.map((f) => <img key={f.src} src={f.src} alt="" className={styles[f.cls]} />)}
        </div>
        <img src="/design/service/cursor.svg" alt="" className={styles.cursor} />
      </div>
    );
  }
  if (kind === 'days') {
    return (
      <div className={styles.visual} aria-hidden="true">
        <div className={styles.days}>
          {DAYS.map(([d, n], i) => (
            <span key={d} className={i === 1 ? styles.dayOn : styles.day}><span>{d}</span><span>{n}</span></span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={styles.visual} aria-hidden="true">
      <img src="/design/service/step-visual.webp" alt="" className={styles.still} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}

export function Steps({ title, subtitle, video, steps = [], visuals = DEFAULT_VISUALS, tone }) {
  if (!steps.length) return null;
  return (
    <section className={clsx(styles.section, (tone === 'warm' || tone === 'hub') && styles[tone])} aria-labelledby="steps-title">
      <div className={styles.head}>
        <h2 id="steps-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      {video?.src ? (
        <div className={styles.video}><VideoCard src={video.src} title={video.title} width={354} height={300} rounded /></div>
      ) : null}
      {/* Focusable: on a phone the row scrolls sideways, and the keyboard must reach it too. */}
      <ol className={styles.rail} tabIndex={0} aria-labelledby="steps-title">
        {steps.map((s, i) => (
          <li key={`${s.title}-${i}`} className={styles.card}>
            <Visual kind={visuals[i] || 'still'} />
            <div className={styles.text}>
              <span className={styles.label}>Step {i + 1}</span>
              <h3 className={styles.stepTitle}>{s.title}</h3>
              <p className={styles.body}>{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default Steps;
