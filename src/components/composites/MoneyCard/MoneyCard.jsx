'use client';

import clsx from 'clsx';
import { Button } from '@/components/primitives/Button';
import { StatusPill } from '@/components/primitives/StatusPill';
import { Copy } from '@/components/composites/SessionCard';
import styles from './MoneyCard.module.css';

/**
 * Money on the client's account screens (story 3.8; Figma 8074:13442, the Payments
 * card; the Refunds list, 8063:4520 and 8059:25521, draws the same card and moves
 * onto it in 3.9). From the top:
 *
 *   the amount (primary, 18 semibold) and the status in words with its mark
 *   the reference ("ID:", the value, copy) and when
 *   a rule and a line of body text (`note`), when there is one
 *   the View Details rail, when `onViewDetails` is given
 *
 *     <MoneyCard amount="₹1,500" status={{ label: 'Paid', icon: Icon12.done }}
 *       reference="order_Pq7XkE2mT9aZ1c" copyValue="order_Pq7XkE2mT9aZ1c"
 *       copyLabel="Copy the payment id" when="2 Dec 2026, 12:30 PM"
 *       note="1 session · Meera Nair" onViewDetails={open} />
 *
 * Every value is a string the caller formats (money with `money`, the time in IST).
 * Colours are roles: inside a data-k-skin="dec12" root the status marks passed in
 * (Icon12) decide their own colour; the amount is primary text, or text-brand with
 * `amountTone="brand"` (Payments, 8074:13463, 17 Dec fidelity).
 *
 * Without an `amount` (a refund whose amount is not decided yet) the reference takes its place.
 */
export function MoneyCard({
  amount,
  status,
  reference,
  copyValue,
  copyLabel = 'Copy the id',
  when,
  note,
  onViewDetails,
  detailsLabel = 'View Details',
  amountTone = 'primary',
  className,
  ...rest
}) {
  const id = reference ? (
    <span className={styles.id}>
      <span className={styles.idK}>ID:</span>
      <span className={styles.idV}>{reference}</span>
      <Copy value={String(copyValue ?? reference)} label={copyLabel} />
    </span>
  ) : <span />;
  const hasAmount = amount != null;
  return (
    <article className={clsx(styles.card, className)} data-money-card="" {...rest}>
      <div className={styles.top}>
        <div className={styles.row}>
          {hasAmount ? <span className={clsx(styles.amount, amountTone === 'brand' && styles.amountBrand)}>{amount}</span> : id}
          {status ? (
            <StatusPill tone="info" className={styles.status}>{status.icon}{status.label}</StatusPill>
          ) : null}
        </div>
        <div className={styles.row}>
          {hasAmount ? id : null}
          {when ? <span className={styles.when}>{when}</span> : null}
        </div>
      </div>
      {note ? (
        <>
          <div className={styles.rule} />
          <p className={styles.note}>{note}</p>
        </>
      ) : null}
      {onViewDetails ? (
        <Button kind="quiet" fullWidth className={styles.rail} onPress={onViewDetails}>{detailsLabel}</Button>
      ) : null}
    </article>
  );
}

export default MoneyCard;
