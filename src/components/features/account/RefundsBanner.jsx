'use client';

/**
 * The refunds banner. My sessions draws "1 refund on its way" (Figma 10947:9915, 1 Jan 2027);
 * Payments keeps its own drawing with `tone="brand"` ("Active refunds: n", View all;
 * Figma 8074:13450). It opens /profile/refunds. The caller shows it only when count > 0.
 *
 * `stuck` counts the open refunds that failed and wait for staff: with one of those the
 * banner does not say that the money is on its way.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import clsx from 'clsx';
import { Glass, screenStyles as screen } from './Screen';
import styles from './account.module.css';

/* Figma's chevron-right (18 px, 1.5 stroke; 8074:13457), in the words' colour. */
const CHEVRON = (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" className={styles.bannerChevron}>
    <path d="M6.75 13.5L11.25 9L6.75 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** "1 refund on its way", "2 refunds on their way", or "… in progress" while one is stuck. */
export const refundsLine = (count, stuck = 0) => {
  const n = `${count} refund${count === 1 ? '' : 's'}`;
  if (stuck > 0) return `${n} in progress`;
  return `${n} on ${count === 1 ? 'its' : 'their'} way`;
};

export function RefundsBanner({ count, stuck = 0, onOpen, tone }) {
  if (tone !== 'brand') {
    return (
      <button type="button" className={`${screen.tapRow} ${screen.tap68}`} onClick={onOpen}>
        <Glass name="refund" size={44} />
        <span className={screen.tapText}><span className={screen.tapTitle}>{refundsLine(count, stuck)}</span></span>
        <SizedIcon name="chevron-right" size={17} />
      </button>
    );
  }
  return (
    <button type="button" className={styles.banner} onClick={onOpen}>
      <span className={styles.bannerIcon} aria-hidden="true">
        <img src="/design/account/refunds-brand.svg" alt="" width={32} height={32} style={{ width: 32, height: 32 }} />
      </span>
      <span className={styles.bannerText}>Active refunds: {count}</span>
      <span className={clsx(styles.bannerAll, styles.bannerAllBrand)}>View all {CHEVRON}</span>
    </button>
  );
}

export default RefundsBanner;
