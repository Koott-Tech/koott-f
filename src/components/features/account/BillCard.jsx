/**
 * What was paid, on Session details and Refund details (Figma 10947:10030, 10947:10161):
 * the fee, the coupon's code and what it took off, then the total. Every amount comes
 * already written, from koott-b's figures; nothing is worked out here.
 */
import { screenStyles as screen } from './Screen';
import styles from './BillCard.module.css';

export function BillCard({ fee, code, off, totalLabel, total }) {
  return (
    <section className={`${screen.card} ${styles.bill}`} aria-label="Bill" data-bill="">
      {fee ? <p className={styles.row}><span>Session fee</span><b>{fee}</b></p> : null}
      {off ? <p className={`${styles.row} ${styles.off}`}><span>{code || 'Coupon'}</span><b>− {off}</b></p> : null}
      {fee || off ? <div className={styles.rule} /> : null}
      <p className={styles.total}><span>{totalLabel}</span><b>{total}</b></p>
    </section>
  );
}

export default BillCard;
