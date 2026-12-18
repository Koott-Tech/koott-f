/**
 * PageHead (sections, story 6.1): the top of a reading or marketing page, as
 * the Phase 1 mockups draw it (`.pagehead` in faq.html, contact.html): an
 * optional overline, the page's h1 and an optional line under it.
 *
 *   <PageHead title="Privacy Policy" />
 *   <PageHead overline="Help" title="Frequently Asked Questions" lead="Answers to …" />
 *
 * `titleId` sets the h1's id (for an aria-labelledby); `className` goes on the root.
 * A server component: no state.
 */
import clsx from 'clsx';
import styles from './PageHead.module.css';

export function PageHead({ overline, title, lead, titleId, className }) {
  return (
    <header className={clsx(styles.head, className)}>
      {overline ? <p className={styles.overline}>{overline}</p> : null}
      <h1 id={titleId} className={styles.title}>{title}</h1>
      {lead ? <p className={styles.lead}>{lead}</p> : null}
    </header>
  );
}

export default PageHead;
