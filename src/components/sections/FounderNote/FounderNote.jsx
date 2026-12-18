/**
 * FounderNote (sections, story 6.1; W5): About's "Note from founder" (Figma
 * 10183:14646): the heading ("Note" in Figma's handwriting, as a picture whose
 * alt is the word) and the letter as one picture exported from the frame, its
 * alt the letter's full text, so no handwriting font is loaded.
 *
 *   <FounderNote heading={{ word: 'Note', rest: ' from founder' }} src="/design/about/founder-note.webp"
 *                width={398} height={728} alt="Dear friend, …" />
 *
 * A server component.
 */
import Image from 'next/image';
import styles from './FounderNote.module.css';

export function FounderNote({ heading, src, width, height, alt }) {
  return (
    <section className={styles.section} aria-labelledby="founder-note-title">
      <h2 id="founder-note-title" className={styles.title}>
        <img className={styles.word} src="/design/about/note-word.webp" alt={heading.word} width={72} height={31} style={{ width: 72, height: 30.5 }} />
        {heading.rest}
      </h2>
      <div className={styles.letter}>
        <Image src={src} alt={alt} width={width} height={height} sizes="398px" className={styles.image} />
      </div>
    </section>
  );
}

export default FounderNote;
