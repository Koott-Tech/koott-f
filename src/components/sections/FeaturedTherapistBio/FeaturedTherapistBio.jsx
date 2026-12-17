/**
 * FeaturedTherapistBio (sections, story 7.1): a psychologist introduced in a
 * quiet card ("Meet Aswathy" 10348:7647): the face, a two-line heading, then
 * her paragraphs.
 *
 *   <FeaturedTherapistBio photo="/design/service/aswathy.webp" lines={['Hey, meet Aswathy!', 'Clinical psychologist in Kochi']} paragraphs={['…']} />
 *
 * Drawn nothing without paragraphs.
 */
import styles from './FeaturedTherapistBio.module.css';

export function FeaturedTherapistBio({ photo, lines = [], paragraphs = [] }) {
  if (!paragraphs.length) return null;
  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        {photo ? <img src={photo} alt="" width={72} height={72} className={styles.face} style={{ width: 72, height: 72 }} /> : null}
        <div className={styles.text}>
          {lines.length ? <h3 className={styles.heading}>{lines.map((l) => <span key={l} className={styles.line}>{l}</span>)}</h3> : null}
          {paragraphs.map((p, i) => <p key={`b-${i}`} className={styles.para}>{p}</p>)}
        </div>
      </div>
    </div>
  );
}

export default FeaturedTherapistBio;
