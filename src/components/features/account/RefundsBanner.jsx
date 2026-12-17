'use client';

/**
 * The "Active refunds" banner (story 3.6 drew it on My sessions; story 3.8 shares
 * it with Payments; Figma 10101:11901): the two-tone ₹ refresh, "Active refunds: n",
 * and a grey "View all" with its chevron. It opens /profile/refunds. The caller
 * shows it only when n > 0.
 *
 * `tone="brand"` is Payments' own drawing (Figma 8074:13450, 17 Dec fidelity): the
 * refresh ring, "View all" and its chevron in text/brand (#5E8300).
 */

import clsx from 'clsx';
import styles from './account.module.css';

/* Figma's chevron-right (18 px, 1.5 stroke; 10101:11908, 8074:13457), in the words' colour. */
const CHEVRON = (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" className={styles.bannerChevron}>
    <path d="M6.75 13.5L11.25 9L6.75 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export function RefundsBanner({ count, onOpen, tone }) {
  const brand = tone === 'brand';
  return (
    <button type="button" className={styles.banner} onClick={onOpen}>
      <span className={styles.bannerIcon} aria-hidden="true">
        <img src={brand ? '/design/account/refunds-brand.svg' : '/design/account/refunds.svg'} alt="" width={32} height={32} style={{ width: 32, height: 32 }} />
      </span>
      <span className={styles.bannerText}>Active refunds: {count}</span>
      <span className={clsx(styles.bannerAll, brand && styles.bannerAllBrand)}>View all {CHEVRON}</span>
    </button>
  );
}

export default RefundsBanner;
