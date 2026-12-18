/**
 * SelfCheckBand (sections, story 7.2): "Not sure what to call it?" on the lime
 * band (Figma 10312:10930; also the Blog hub, 6.2): the heading and its line,
 * a white card per self-check (title, a short line, an arrow; the whole card
 * one link) and a text link under them.
 *
 *   <SelfCheckBand title="…" text="…" items={[{ title, meta, href }]} link={{ label, href }} />
 *
 * Drawn nothing without a title.
 */
import Link from 'next/link';
import styles from './SelfCheckBand.module.css';

export function SelfCheckBand({ title, text, items = [], link, headingLevel = 2 }) {
  if (!title) return null;
  const H = `h${headingLevel}`;
  return (
    <section className={styles.band} aria-labelledby="self-check-title">
      <div className={styles.head}>
        <H id="self-check-title" className={styles.title}>{title}</H>
        {text ? <p className={styles.text}>{text}</p> : null}
      </div>
      {items.map((it) => (
        <Link key={`${it.title}-${it.href}`} href={it.href} className={styles.card}>
          <span className={styles.cardText}>
            <span className={styles.cardTitle}>{it.title}</span>
            {it.meta ? <span className={styles.meta}>{it.meta}</span> : null}
          </span>
          <img src="/design/concerns/arrow-right.svg" alt="" width={22} height={22} style={{ width: 22, height: 22 }} />
        </Link>
      ))}
      {link?.href ? <Link href={link.href} className={styles.link}>{link.label}</Link> : null}
    </section>
  );
}

export default SelfCheckBand;
