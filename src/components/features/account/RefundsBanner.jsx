'use client';

/**
 * The "Active refunds" banner (story 3.6 drew it on My sessions; story 3.8 shares
 * it with Payments; Figma 10101:11901): the two-tone ₹ refresh, "Active refunds: n",
 * and a grey "View all" with its chevron. It opens /profile/refunds. The caller
 * shows it only when n > 0.
 */

import { Icon as KIcon } from '@/components/primitives/Icon';
import styles from './account.module.css';

export function RefundsBanner({ count, onOpen }) {
  return (
    <button type="button" className={styles.banner} onClick={onOpen}>
      <span className={styles.bannerIcon} aria-hidden="true">
        <img src="/design/account/refunds.svg" alt="" width={32} height={32} style={{ width: 32, height: 32 }} />
      </span>
      <span className={styles.bannerText}>Active refunds: {count}</span>
      <span className={styles.bannerAll}>View all <KIcon name="chevron-right" size={16} tone="current" /></span>
    </button>
  );
}

export default RefundsBanner;
