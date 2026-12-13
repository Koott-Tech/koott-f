import clsx from 'clsx';
import styles from './Bill.module.css';

/**
 * One line of a bill (story 3.3, requirement 2; Figma Review 7858:85934 "Bill";
 * EXPERIENCE › Composites › PriceRow). The label on the left (with an optional
 * detail after it, e.g. "(3 session x 1,199)"), the amount on the right.
 *
 *   <PriceRow label="Plan Total" detail="(3 session x ₹1,199)" value="₹3,897" strong />
 *   <PriceRow label="Pack discount" value="− ₹298" tone="discount" tag />
 *   <PriceRow label="Govt. Taxes" value="₹18" tone="muted" tag rule="solid" />
 *
 *   tone   'default' | 'discount' (text-brand) | 'muted' (text-tertiary)
 *          | 'success' (status success-text: Session details' coupon, story 3.7)
 *   strong the value in label weight (the first line)
 *   tag    the label underlined with a dashed rule, as Figma draws the adjustments
 *   rule   'dashed' | 'solid' — a rule under the row, before the next group
 */
export function PriceRow({ label, detail, value, tone = 'default', strong = false, tag = false, rule, className }) {
  return (
    <>
      <div className={clsx(styles.row, className)} data-price-row="">
        <span className={styles.label}>
          <span className={clsx(tag && styles.tag)}>{label}</span>
          {detail ? <span className={styles.detail}>{detail}</span> : null}
        </span>
        <span className={clsx(styles.value, styles[tone], strong && styles.strong)}>{value}</span>
      </div>
      {rule ? <span className={clsx(styles.rule, rule === 'dashed' && styles.dashed)} aria-hidden="true" /> : null}
    </>
  );
}

/**
 * A bill: its PriceRows, the total and, when there is one, what was saved
 * (story 3.3; Figma 7858:85934; EXPERIENCE › Composites › Bill). Booking's Review
 * draws it; the payment result and receipts (E04, E05) reuse it.
 *
 *   <Bill total="₹3,399" saved="You saved ₹498 on this booking">
 *     <PriceRow ... />
 *   </Bill>
 *
 * Session details (story 3.7; Figma 8064:25998, 10099:11787) draws the paid bill:
 * `roomy` (20 padding, 14 between rows), and `savedArt` (the coupon illustration in
 * place of the sparkle) with `savedTone="green"` (green-700 on brand-soft). Booking
 * passes neither, so its bill does not move.
 */
export function Bill({ children, totalLabel = 'Total', total, saved, savedArt, savedTone = 'olive', roomy = false, className, ...rest }) {
  return (
    <div className={clsx(styles.bill, className)} data-bill="" {...rest}>
      <div className={clsx(styles.lines, roomy && styles.roomy)}>
        {children}
        <span className={styles.rule} aria-hidden="true" />
        <div className={clsx(styles.row, styles.totalRow)}>
          <span className={styles.totalLabel}>{totalLabel}</span>
          <span className={styles.totalValue}>{total}</span>
        </div>
      </div>
      {saved ? (
        <p className={clsx(styles.saved, savedTone === 'green' && styles.savedGreen)}>
          {savedArt || <svg className={styles.sparkle} viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
            <path d="M10 2.5c.6 3.6 2.3 5.3 5.9 5.9-3.6.6-5.3 2.3-5.9 5.9-.6-3.6-2.3-5.3-5.9-5.9 3.6-.6 5.3-2.3 5.9-5.9Z" fill="currentColor" />
            <path d="M15.4 12.6c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5Z" fill="currentColor" />
          </svg>}
          {saved}
        </p>
      ) : null}
    </div>
  );
}

export default Bill;
