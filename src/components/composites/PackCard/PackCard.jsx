'use client';

import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import styles from './PackCard.module.css';

/* The pips at the Figma shapes (10098:9589-9591): a used session is a solid lime
   check-circle, one still to use a solid grey plus-circle. Colours are tokens. */
const USED = (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" className={styles.used}>
    <path fillRule="evenodd" clipRule="evenodd" fill="currentColor" d="M9 .75a8.25 8.25 0 1 0 0 16.5A8.25 8.25 0 0 0 9 .75Zm3.905 6.53a.75.75 0 0 0-1.06-1.06L7.875 10.19 6.155 8.47a.75.75 0 0 0-1.06 1.06l2.25 2.25a.75.75 0 0 0 1.06 0l4.5-4.5Z" />
  </svg>
);
const FREE = (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" className={styles.free}>
    <path fillRule="evenodd" clipRule="evenodd" fill="currentColor" d="M9 .75a8.25 8.25 0 1 0 0 16.5A8.25 8.25 0 0 0 9 .75Zm0 4.5a.75.75 0 0 1 .75.75v2.25H12a.75.75 0 0 1 0 1.5H9.75V12a.75.75 0 0 1-1.5 0V9.75H6a.75.75 0 0 1 0-1.5h2.25V6A.75.75 0 0 1 9 5.25Z" />
  </svg>
);

/** At most this many pips; a bigger pack still says its count in the pill. */
export const MAX_PIPS = 6;

/**
 * "3 Months", "6 Weeks", "45 days" from a pack's validity in days (story 3.14's
 * `validity_days`), or "Until 13 Mar 2027" from `valid_until` when only the date is
 * known (India's day). '' when the pack has neither: the card then leaves the
 * Validity cell out.
 */
export function packValidity(pack) {
  const days = Number(pack?.validity_days);
  if (Number.isInteger(days) && days > 0) {
    if (days === 365 || days === 366) return '1 Year';
    if (days % 30 === 0) return `${days / 30} Month${days === 30 ? '' : 's'}`;
    if (days % 7 === 0) return `${days / 7} Week${days === 7 ? '' : 's'}`;
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  const until = pack?.valid_until ? new Date(pack.valid_until) : null;
  if (until && !Number.isNaN(until.getTime())) {
    const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(until);
    return `Until ${day}`;
  }
  return '';
}

/**
 * A session pack (story 3.7; Figma 10098:9572 on Session details 8063:4315, the
 * same card Account draws; 03-account §3 item 8). Account (3.5) adopts it.
 *
 *   Session Pack | Validity        "3 Sessions" | "3 Months" (no Validity cell when
 *                                  `validity` is empty: older packs carry none)
 *   pips, "<left>/<total> left"    used = lime check-circle, unused = grey plus-circle;
 *                                  the pill is how "Left to use" shows (Q14)
 *   Book Follow-up ›               the lime primary, only when `onBook` or `bookHref`
 *                                  is given (a pack with nothing left has none)
 *
 *   <PackCard total={3} left={2} validity="3 Months" onBook={() => router.push('/profile/packages')} />
 *
 * Colours are roles: inside a data-k-skin="dec12" root the button is the lime primary
 * with the forest label.
 */
export function PackCard({ total, left, validity = '', onBook, bookHref, bookLabel = 'Book Follow-up', className, ...rest }) {
  const all = Math.max(Number(total) || 0, 0);
  const free = Math.min(Math.max(Number(left) || 0, 0), all);
  const used = all - free;
  const pips = Math.min(all, MAX_PIPS);
  const book = onBook || bookHref;
  return (
    <div className={clsx(styles.card, className)} data-pack-card="" {...rest}>
      <div className={styles.cells}>
        <div className={styles.cell}>
          <span className={styles.label}>Session Pack</span>
          <span className={styles.value}>{all} Session{all === 1 ? '' : 's'}</span>
        </div>
        {validity ? (
          <>
            <span className={styles.split} aria-hidden="true" />
            <div className={styles.cell}>
              <span className={styles.label}>Validity</span>
              <span className={styles.value}>{validity}</span>
            </div>
          </>
        ) : null}
      </div>
      <div className={styles.rule} aria-hidden="true" />
      <div className={styles.foot}>
        <div className={styles.progress}>
          <span className={styles.pips} aria-hidden="true">
            {Array.from({ length: pips }, (_, i) => <span key={i} className={styles.pip}>{i < used ? USED : FREE}</span>)}
          </span>
          <span className={styles.left}>{free}/{all} left</span>
        </div>
        {book ? (
          <Button kind="primary" size="sm" iconEnd="chevron-right" className={styles.book} onPress={onBook} href={bookHref}>
            {bookLabel}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export default PackCard;
