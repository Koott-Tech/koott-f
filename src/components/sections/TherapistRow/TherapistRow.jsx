/**
 * TherapistRow (sections, story 7.1): "We made it easy for you to choose." and
 * the page's therapists (Figma 10346:7665): an eyebrow, the heading, the shared
 * TherapistGrid cards, and the "View More" pill with three faces that opens
 * the listing.
 *
 *   <TherapistRow eyebrow="…" title="…" therapists={[{ row, nextAt, slotsOnDay }]}
 *     moreHref="/book-malayali-psychologists?concern=anxiety" moreLabel="View More" />
 *
 * `subtitle` (D6.3) is the line under the heading in the location template
 * ("Meet Our Psychologists", Figma 10459:8238).
 *
 * `therapists` are the API rows in booking order (lib/servicePageData); the
 * cards are built from them in the client grid.
 *
 * Drawn nothing when there are no therapists to show (the list did not load):
 * a heading above nothing is not drawn.
 */
import Link from 'next/link';
import { TherapistRowGrid } from './TherapistRowGrid';
import styles from './TherapistRow.module.css';

const FACES = ['/design/service/face-1.webp', '/design/service/face-5.webp', '/design/service/face-4.webp'];

export function TherapistRow({ eyebrow, title, subtitle, therapists = [], moreHref, moreLabel = 'View More' }) {
  if (!therapists?.length) return null;
  return (
    <section className={styles.section} aria-labelledby="therapists-title">
      <div className={styles.head}>
        {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
        <h2 id="therapists-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
      </div>
      <div className={styles.grid}>
        <TherapistRowGrid entries={therapists} aria-label={title || 'Therapists'} />
      </div>
      {moreHref ? (
        <Link href={moreHref} className={styles.more}>
          <span className={styles.faces} aria-hidden="true">
            {FACES.map((f) => <img key={f} src={f} alt="" width={28} height={28} style={{ width: 28, height: 28 }} />)}
          </span>
          <span>{moreLabel}</span>
          <img src="/design/service/chevron-right.svg" alt="" width={18} height={18} style={{ width: 18, height: 18 }} />
        </Link>
      ) : null}
    </section>
  );
}

export default TherapistRow;
