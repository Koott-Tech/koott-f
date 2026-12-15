import clsx from 'clsx';
import { Icon } from '../Icon';
import styles from './StatusPill.module.css';

export const STATUS_TONES = ['success', 'error', 'warning', 'info', 'offer', 'quiet'];

/**
 * A small status label (story 1.3). The words carry the meaning ("Paid",
 * "Cancelled"); the colour only repeats it.
 *
 *   <StatusPill tone="success">Paid</StatusPill>
 *   <StatusPill tone="offer" icon="award-01">20% off</StatusPill>
 *   <StatusPill tone="quiet">Cancelled</StatusPill>   a grey chip (story 3.9; Figma 8063:4686)
 */
export function StatusPill({ tone = 'info', icon, className, children, ...rest }) {
  return (
    <span className={clsx(styles.pill, styles[tone], className)} {...rest}>
      {icon ? <Icon name={icon} size={16} tone="current" /> : null}
      {children}
    </span>
  );
}

export default StatusPill;
