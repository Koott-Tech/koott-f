/**
 * ContentTeasers (sections, story 7.1): "Confused, how to start?" (Figma
 * 10347:8024): recent posts as rows on the warm band, a square cover and the
 * title, then a "View More" pill to the blog.
 *
 *   <ContentTeasers title="…" subtitle="…" posts={[{ title, href, image }]} more={{ label: 'View More', href: '/blog' }} />
 *
 * Drawn nothing without posts (the blog did not load): no empty frames.
 */
import Link from 'next/link';
import { PillLink } from '../PillLink';
import styles from './ContentTeasers.module.css';

export function ContentTeasers({ title, subtitle, posts = [], more }) {
  if (!posts?.length) return null;
  return (
    <section className={styles.section} aria-labelledby="teasers-title">
      <div className={styles.column}>
        <h2 id="teasers-title" className={styles.title}>{title}</h2>
        {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        <ul className={styles.list}>
          {posts.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className={styles.row}>
                {p.image
                  ? <img src={p.image} alt="" width={88} height={88} loading="lazy" className={styles.thumb} style={{ width: 88, height: 88 }} />
                  : <span className={styles.thumb} aria-hidden="true" />}
                <span className={styles.postTitle}>{p.title}</span>
              </Link>
            </li>
          ))}
        </ul>
        {more?.href ? <PillLink href={more.href} tone="light" className={styles.more}>{more.label}</PillLink> : null}
      </div>
    </section>
  );
}

export default ContentTeasers;
