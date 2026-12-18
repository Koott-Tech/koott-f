/**
 * CtaBand (sections, story 7.1): a full-width call to action, in the three
 * looks the 12 Dec Figma draws:
 *
 *   tone "lime"  (10347:7501, 10347:7852): lime band, forest heading, a line, a forest pill
 *   tone "sky"   (10347:7737): the sky picture, white heading and line, the lime button
 *   tone "dark"  (10347:8118, 10348:9040): forest band, white heading, the lime button
 *
 *   <CtaBand tone="lime" eyebrow="…" title="…" text="…" action={{ label, href, external }} />
 *
 * `title` may be a list of lines (each its own line, as the dark bands break).
 * Drawn nothing without a title. `actionSize="lg"` draws the 54 px pill (a blog
 * post's lime band, Figma 10328:18248; story 6.2).
 * `actionTone` (D6.4a) overrides the pill's tone: the marketing hubs' dark band
 * draws a white pill ("Get Guidance", Figma 10456:8559), with `actionSize="lg"`.
 */
import clsx from 'clsx';
import { PillLink } from '../PillLink';
import styles from './CtaBand.module.css';

export function CtaBand({ tone = 'lime', eyebrow, title, text, action, headingLevel = 2, actionSize, actionTone }) {
  if (!title || (Array.isArray(title) && !title.length)) return null;
  const H = `h${headingLevel}`;
  const lines = Array.isArray(title) ? title : [title];
  const texts = Array.isArray(text) ? text : text ? [text] : [];
  return (
    <section className={clsx(styles.band, styles[tone])}>
      {tone === 'sky' ? <img src="/design/service/band-sky.webp" alt="" className={styles.skyImg} /> : null}
      {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
      <H className={styles.title}>
        {lines.map((l, i) => <span key={`${l}-${i}`} className={styles.line}>{l}</span>)}
      </H>
      {texts.map((t, i) => <p key={`${t}-${i}`} className={styles.text}>{t}</p>)}
      {action?.href ? (
        <PillLink href={action.href} external={action.external} tone={actionTone || (tone === 'lime' ? 'dark' : 'lime')} size={actionSize} className={styles.action}>
          {action.label}
        </PillLink>
      ) : null}
    </section>
  );
}

export default CtaBand;
