/**
 * A role at /jobs/<slug> on the 12 Dec look (story 6.3 requirement 3; no Figma
 * frame: the Phase 1 job.html): "Careers" back to /jobs, the title (the page's
 * one h1), its tags (team, type, place) and experience, the description in
 * ArticleBody's reading column, and the apply card that stays at the bottom
 * while reading and opens the application form (today's body, unchanged).
 *
 * Presentational, rendered on the server from koott-b's role. A sample role
 * (lib/careerSeo, while the CMS has none at that slug) applies through
 * /get-in-touch, as before.
 */
import Link from 'next/link';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { ArticleBody } from '@/components/sections/ArticleBody';
import { JobTags } from '@/components/sections/JobList';
import base from '@/components/templates/ServicePage/ServicePage.module.css';
import { JOB_COPY } from '@/data/careersPage';
import { jobTags } from '@/lib/careers/teams';
import { jobBlocks } from '@/lib/careers/description';
import { ApplySheet } from './ApplySheet';
import styles from './Careers.module.css';

const years = (job) => {
  const min = job.min_experience_years;
  const max = job.max_experience_years;
  return min || max ? JOB_COPY.experience(min, max) : null;
};

export function JobPage({ job }) {
  const tags = jobTags(job);
  const exp = years(job);
  const allTags = exp ? [...tags, { label: exp, tone: 'plain' }] : tags;
  const meta = tags.filter((t) => t.tone === 'plain').map((t) => t.label).join(' · ');
  return (
    <article className={base.root} data-k-skin="dec12" data-page="job">
      <div className={styles.job}>
        <Link href="/jobs" className={styles.back}>
          <Icon name="arrow-left" size={20} tone="current" />
          <span><span className={styles.visuallyHidden}>{JOB_COPY.backLead}</span>{JOB_COPY.back}</span>
        </Link>
        <header className={styles.head}>
          <h1 className={styles.jobTitle}>{job.title}</h1>
          <JobTags tags={allTags} />
        </header>
        <div className={styles.jobBody}>
          <ArticleBody look="article" blocks={jobBlocks(job.description)} />
        </div>
        <aside className={styles.applyCard} data-k-kb-bar="" aria-label={JOB_COPY.apply}>
          <div className={styles.applyInfo}>
            <span className={styles.applyName}>{job.title}</span>
            {meta ? <span className={styles.applyMeta}>{meta}</span> : null}
          </div>
          <div className={styles.applyAction}>
            {job.sample
              ? <Button size="lg" href="/get-in-touch">{JOB_COPY.apply}</Button>
              : <ApplySheet slug={job.slug} label={JOB_COPY.apply} title={JOB_COPY.applyTitle(job.title)} idPrefix="job" />}
          </div>
        </aside>
      </div>
    </article>
  );
}

export default JobPage;
