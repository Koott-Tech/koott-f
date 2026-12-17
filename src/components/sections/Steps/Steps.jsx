/**
 * Steps (sections, story 7.1): "How Online Counselling Works at Koott" (Figma
 * 10346:8490): the heading and its line, the "how to book" video still, then
 * the steps as cards in a row that scrolls sideways on a phone (four across
 * from 1024). Each card has Figma's picture for its place (faces, a week,
 * a still), a "STEP n" label, the title and the line.
 *
 *   <Steps title="…" subtitle="…" video={{ src, title }} steps={[{ title, body }]} />
 *
 * The pictures are decoration (hidden from assistive tech). Drawn nothing
 * without steps.
 */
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

function Visual({ index }) {
  if (index === 0) {
    return (
      <div className={styles.visual} aria-hidden="true">
        <div className={styles.faces}>
          {FACES.map((f) => <img key={f.src} src={f.src} alt="" className={styles[f.cls]} />)}
        </div>
        <img src="/design/service/cursor.svg" alt="" className={styles.cursor} />
      </div>
    );
  }
  if (index === 1) {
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

export function Steps({ title, subtitle, video, steps = [] }) {
  if (!steps.length) return null;
  return (
    <section className={styles.section} aria-labelledby="steps-title">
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
            <Visual index={i} />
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
