'use client';

import clsx from 'clsx';
import {
  Button as AriaButton,
  Text,
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastContent as AriaToastContent,
  UNSTABLE_ToastQueue as ToastQueue,
  UNSTABLE_ToastRegion as AriaToastRegion,
} from 'react-aria-components';
import { Icon } from '../Icon';
import styles from './Toast.module.css';

/** How long a toast stays (EXPERIENCE › Component catalogue: 4s). */
export const TOAST_TIMEOUT = 4000;

/** The one queue the page's <ToastRegion /> shows (one toast at a time). */
export const toastQueue = new ToastQueue({ maxVisibleToasts: 1 });

/**
 * Show a confirmation ("Saved", "Link copied"). Never for an error that needs
 * action: errors stay on the screen (StateBlock, inline field errors).
 *
 *   showToast('Moved to Thu, 7:30 pm');
 *   showToast('Link copied', { icon: 'share-07' });
 */
export function showToast(text, { icon = 'check-circle', timeout = TOAST_TIMEOUT } = {}) {
  return toastQueue.add({ text, icon }, { timeout });
}

/** The toast's look on its own, without the queue (the kit page's still example). */
export function ToastBody({ text, icon = 'check-circle', className, children }) {
  return (
    <div className={clsx(styles.toast, className)}>
      <Icon name={icon} size={20} tone="on-brand" />
      <span className={styles.text}>{text}</span>
      {children}
    </div>
  );
}

/**
 * Where toasts appear: bottom centre, above any sticky bar. Put one in a page
 * (or a layout) that calls showToast. react-aria makes it a labelled landmark
 * (F6 reaches it) and announces each toast.
 */
export function ToastRegion({ queue = toastQueue, className }) {
  return (
    <AriaToastRegion queue={queue} aria-label="Notifications" className={clsx(styles.region, className)}>
      {({ toast }) => (
        <AriaToast toast={toast} className={clsx(styles.toast, styles.live)}>
          <Icon name={toast.content.icon || 'check-circle'} size={20} tone="on-brand" />
          <AriaToastContent className={styles.text}>
            <Text slot="title">{toast.content.text}</Text>
          </AriaToastContent>
          <AriaButton slot="close" aria-label="Dismiss" className={styles.close}>
            <Icon name="x-close" size={16} tone="on-brand" />
          </AriaButton>
        </AriaToast>
      )}
    </AriaToastRegion>
  );
}

export default ToastRegion;
