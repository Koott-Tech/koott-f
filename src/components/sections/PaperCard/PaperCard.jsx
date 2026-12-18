/**
 * PaperCard (sections, story 6.1): About's "Backed by research" (Figma
 * 10183:14026): the lime card with the paper drawn as two sheets and a "Peer
 * reviewed" seal, the journal and date, the title ("Koottkari" in brand
 * colour), who published it, two badges and the actions.
 *
 *   <PaperCard title="Backed by research" journal date brand rest sheetTitle authors
 *              initials published seal badges read download url />
 *
 * With no `url` (held, Q19) the two actions are drawn as Figma draws them but
 * do nothing (disabled buttons), so nothing pretends to open a paper. The
 * drawing is decoration (aria-hidden); its words are in the card's text.
 * The seal and the badges float gently (FloatAccent). A server component.
 */
import { FloatAccent } from '../FloatAccent';
import styles from './PaperCard.module.css';

function Action({ url, className, label, children, download = false }) {
  if (url) {
    return (
      <a className={className} href={url} target="_blank" rel="noopener noreferrer" {...(download ? { 'aria-label': label, download: '' } : {})}>
        {children}
      </a>
    );
  }
  return <button type="button" className={className} disabled {...(download ? { 'aria-label': label } : {})}>{children}</button>;
}

export function PaperCard({
  id = 'research', title, journal, date, brand, rest, sheetTitle = [], authors, initials = [], published, seal, badges = [], read, download, url = null,
}) {
  const titleId = `${id}-title`;
  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <h2 id={titleId} className={styles.heading}>{title}</h2>
      <div className={styles.card}>
        <div className={styles.art} aria-hidden="true">
          <span className={styles.back} />
          <span className={styles.front}>
            <span className={styles.sheetJournal}>{journal}</span>
            <span className={styles.sheetTitle}>{sheetTitle.map((l) => <span key={l}>{l}</span>)}</span>
            <span className={styles.sheetAuthors}>{authors}</span>
            <span className={styles.lines}>
              {[140, 140, 96, 140, 140, 96, 140].map((w, i) => <span key={`l-${i}`} style={{ width: w }} />)}
            </span>
          </span>
          <FloatAccent index={1} className={styles.sealAt}>
            <span className={styles.seal}>
              <img src="/design/about/seal.svg" alt="" width={86} height={86} style={{ width: 84, height: 84 }} />
              <span>{seal}</span>
            </span>
          </FloatAccent>
        </div>
        <p className={styles.journal}>
          <span>{journal}</span>
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.date}>{date}</span>
        </p>
        <div className={styles.meta}>
          <h3 className={styles.title}><span className={styles.brand}>{brand}</span>{rest}</h3>
          <p className={styles.by}>
            <span className={styles.faces} aria-hidden="true">
              {initials.map((n, i) => <span key={`f-${i}`} className={styles.face}>{n}</span>)}
            </span>
            <span>{published}</span>
          </p>
        </div>
        <ul className={styles.badges}>
          {badges.map((b, i) => (
            <li key={b}>
              <FloatAccent index={i}>
                <span className={styles.badge}>
                  <span className={styles.check} aria-hidden="true">
                    <img src="/design/about/check.svg" alt="" width={14} height={14} style={{ width: 14, height: 14 }} />
                  </span>
                  {b}
                </span>
              </FloatAccent>
            </li>
          ))}
        </ul>
        <div className={styles.actions}>
          <Action url={url} className={styles.read} label={read}>{read}</Action>
          <Action url={url} className={styles.download} label={download} download>
            <img src="/design/about/download.svg" alt="" width={24} height={24} style={{ width: 24, height: 24 }} />
          </Action>
        </div>
      </div>
    </section>
  );
}

export default PaperCard;
