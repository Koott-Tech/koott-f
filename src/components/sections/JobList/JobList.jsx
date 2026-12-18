/**
 * JobList (sections, story 6.3): the open roles as Figma's Careers v2 draws
 * them ("Open roles", 10312:10123): one row per role between hairlines, its
 * title, its tags (the team in lime, the type and the place in grey) and an
 * arrow; the whole row is one link to /jobs/<slug>.
 *
 *   <JobList jobs={[{ slug, title, tags: [{ label, tone: 'team' | 'plain' }] }]} />
 *
 * `headingLevel` (default 3): the level of each role's title. Drawn nothing without jobs.
 * JobTags draws a role's tags on their own (the job page).
 */
import Link from 'next/link';
import clsx from 'clsx';
import styles from './JobList.module.css';

export const jobHref = (slug) => `/jobs/${encodeURIComponent(slug)}`;

/** A role's tags alone (the job page's head): the team in lime, the rest grey. */
export function JobTags({ tags = [], className }) {
  if (!tags?.length) return null;
  return (
    <span className={clsx(styles.tags, className)}>
      {tags.map((t) => <span key={t.label} className={clsx(styles.tag, t.tone === 'team' && styles.team)}>{t.label}</span>)}
    </span>
  );
}

export function JobList({ jobs = [], headingLevel = 3, className }) {
  if (!jobs.length) return null;
  const H = `h${headingLevel}`;
  return (
    <ul className={clsx(styles.list, className)}>
      {jobs.map((j) => (
        <li key={j.slug} className={styles.item}>
          <Link href={jobHref(j.slug)} className={styles.row}>
            <span className={styles.text}>
              <H className={styles.title}>{j.title}</H>
              <JobTags tags={j.tags} />
            </span>
            <img className={styles.arrow} src="/design/careers/arrow-right.svg" alt="" width={22} height={22} style={{ width: 22, height: 22 }} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default JobList;
