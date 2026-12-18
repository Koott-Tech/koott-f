/**
 * PageHead (sections, story 6.1): the top of a reading or marketing page, as
 * the Phase 1 mockups draw it (`.pagehead` in faq.html, contact.html): an
 * optional overline, the page's h1 and an optional line under it.
 *
 *   <PageHead title="Privacy Policy" />
 *   <PageHead overline="Help" title="Frequently Asked Questions" lead="Answers to …" />
 *
 * `titleId` sets the h1's id (for an aria-labelledby); `className` goes on the root.
 * `headingLevel` (default 1) draws the title as another level, for a page whose
 * h1 is elsewhere (a blog category keeps live's visually hidden h1; story 6.2).
 * A server component: no state.
 */
import clsx from 'clsx';
import styles from './PageHead.module.css';

export function PageHead({ overline, title, lead, titleId, className, headingLevel = 1 }) {
  const H = `h${headingLevel}`;
  return (
    <header className={clsx(styles.head, className)}>
      {overline ? <p className={styles.overline}>{overline}</p> : null}
      <H id={titleId} className={styles.title}>{title}</H>
      {lead ? <p className={styles.lead}>{lead}</p> : null}
    </header>
  );
}

export default PageHead;
