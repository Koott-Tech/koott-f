'use client';

/**
 * TherapistGrid (sections, story 4.1): the therapist listing's cards, and the
 * condition pages' once story 7.1 moves them. Props only: it fetches nothing
 * and draws no colour of its own (EX-10).
 *
 *   <TherapistGrid
 *     items={[{ therapist, nextAt, slotsOnDay, profileHref, bookHref }]}   // the shared TherapistCard's props
 *     lead={<ResumeCard … />}            // drawn over the cards when given (the listing's "Resume your booking")
 *     hintFirst                          // the "Tap to listen" hint on the first card
 *     aria-label="Therapists"
 *   />
 *
 * One column on phones; from 768 as many 320–362 wide columns as fit; from
 * 1100 cards keep their Figma width (362), up to three across in a 1200 page.
 * Each card sits in a list item that can take focus (tabIndex -1, data-grid-item
 * = its index), so "Load more" can move focus to the first new card.
 */

import clsx from 'clsx';
import { TherapistCard } from '@/components/composites/TherapistCard';
import styles from './TherapistGrid.module.css';

export function TherapistGrid({ items = [], lead = null, hintFirst = false, className, 'aria-label': ariaLabel = 'Therapists' }) {
  return (
    <ul className={clsx(styles.grid, className)} aria-label={ariaLabel} data-therapist-grid="">
      {lead ? <li className={clsx(styles.cell, styles.lead)}>{lead}</li> : null}
      {items.map((it, i) => (
        <li key={it.therapist.id} className={styles.cell} tabIndex={-1} data-grid-item={i}>
          <TherapistCard
            therapist={it.therapist}
            nextAt={it.nextAt ?? null}
            slotsOnDay={it.slotsOnDay ?? null}
            profileHref={it.profileHref}
            bookHref={it.bookHref}
            hint={hintFirst && i === 0}
            tagOffset={i}
          />
        </li>
      ))}
    </ul>
  );
}

export default TherapistGrid;
