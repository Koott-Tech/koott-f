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

/**
 * A queue whose toasts leave with an exit (D7b, MO2 gap 16). Closing (the
 * timeout, the ✕, or close(key)) first marks the shown toast data-closing, so
 * its CSS exit plays (.live[data-closing]: 150 ms), and only takes it out of the
 * queue once that animation has finished. Where the toast is not on screen, or
 * the browser can't report animations (tests), it closes at once.
 */
export class ExitingToastQueue extends ToastQueue {
  close(key) {
    const el = typeof document === 'undefined' ? null : document.querySelector(`[data-k-toast="${key}"]`);
    if (!el || typeof el.getAnimations !== 'function') { super.close(key); return; }
    if (el.hasAttribute('data-closing')) return;
    el.setAttribute('data-closing', '');
    const done = () => super.close(key);
    Promise.all(el.getAnimations().map((a) => a.finished)).then(done, done);
  }
}

/** The one queue the page's <ToastRegion /> shows (one toast at a time). */
export const toastQueue = new ExitingToastQueue({ maxVisibleToasts: 1 });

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
        <AriaToast toast={toast} className={clsx(styles.toast, styles.live)} data-k-toast={toast.key}>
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
