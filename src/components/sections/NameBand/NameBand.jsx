/**
 * NameBand (sections, story 6.1): About's "The name" (Figma 10183:13932): the
 * forest band with curved edges, the Malayalam wordmark, "koott means company"
 * (the lime wordmark and the words) and the line under it.
 *
 *   <NameBand malayalam="കൂട്ട്" word="koott" means="means company" line="…" />
 *
 * The wordmarks are pictures of words: their alt is the word. A server component.
 */
import styles from './NameBand.module.css';

export function NameBand({ malayalam, word, means, line }) {
  return (
    <section className={styles.band} aria-labelledby="name-band-title">
      <img className={styles.ml} src="/design/about/koott-malayalam.svg" alt={malayalam} lang="ml" width={108} height={64} style={{ width: 108.475, height: 64.189 }} />
      <h2 id="name-band-title" className={styles.means}>
        <img className={styles.word} src="/design/about/koott-wordmark-lime.svg" alt={word} width={57} height={17} style={{ width: 56.887, height: 16.565 }} />
        <span>{means}</span>
      </h2>
      <p className={styles.line}>{line}</p>
    </section>
  );
}

export default NameBand;
