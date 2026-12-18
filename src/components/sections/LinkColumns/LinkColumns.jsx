/**
 * LinkColumns (sections, D6.4b): the /sitemap list. One block per group, its
 * heading (h2) and its pages as plain links, the blocks in columns from 768;
 * `more` is one closing link (the XML sitemap).
 *
 *   <LinkColumns groups={[{ title: 'Experts', links: [{ label, href }] }]} more={{ label, href }} />
 *
 * Draws nothing without a group that has links.
 */
import Link from 'next/link';
import styles from './LinkColumns.module.css';

export function LinkColumns({ groups = [], more = null }) {
  const shown = (groups || []).filter((g) => g?.title && g.links?.length);
  if (!shown.length) return null;
  return (
    <section className={styles.section} aria-label="Pages">
      <div className={styles.columns}>
        {shown.map((g) => (
          <div key={g.title} className={styles.group}>
            <h2 className={styles.title}>{g.title}</h2>
            <ul className={styles.list}>
              {g.links.map((l) => <li key={l.href}><Link href={l.href} className={styles.link}>{l.label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      {more?.href ? <a href={more.href} className={styles.more}>{more.label}</a> : null}
    </section>
  );
}

export default LinkColumns;
