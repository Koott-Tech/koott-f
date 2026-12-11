import clsx from 'clsx';
import styles from './Spinner.module.css';

/**
 * A small spinner (story 1.3). Spinners appear only inside a pressed button or
 * while a payment is confirmed (EXPERIENCE › Skeleton, Spinner); everything else
 * that loads shows a Skeleton.
 *
 *   <Spinner />                          decorative (inside a Button: the button says it is busy)
 *   <Spinner size={24} label="Confirming your payment" />   announced as a status
 */
export function Spinner({ size = 16, label, className }) {
  const a11y = label ? { role: 'status', 'aria-label': label } : { 'aria-hidden': true };
  return (
    <span className={clsx(styles.spinner, styles[`s${size}`], className)} {...a11y}>
      <svg viewBox="0 0 24 24" fill="none" focusable="false" aria-hidden="true">
        <circle className={styles.track} cx="12" cy="12" r="9" strokeWidth="3" />
        <path className={styles.arc} d="M21 12a9 9 0 0 0-9-9" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export default Spinner;
