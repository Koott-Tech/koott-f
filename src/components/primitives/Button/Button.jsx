'use client';

import clsx from 'clsx';
import { Button as AriaButton, Link as AriaLink } from 'react-aria-components';
import { Icon } from '../Icon';
import { Spinner } from '../Spinner';
import styles from './Button.module.css';

export const BUTTON_KINDS = ['primary', 'secondary', 'quiet', 'ghost', 'danger', 'book'];
export const BUTTON_SIZES = ['lg', 'md', 'sm'];
/** Kit only: draws a state without the pointer or keyboard (the kit page's state rows). */
export const BUTTON_PREVIEW_STATES = ['hover', 'pressed', 'focus'];

/**
 * The button (story 1.3; behaviour from react-aria `Button`).
 *
 *   <Button onPress={save}>Continue</Button>                    primary, md
 *   <Button kind="secondary" size="sm" iconStart="calendar">Change</Button>
 *   <Button loading>Pay ₹1,499</Button>                         spinner over the label; width kept; presses ignored
 *   <Button kind="quiet" href="/book-malayali-psychologists">View all therapists</Button>   a link that looks like a button
 *
 * Kinds: primary (one per screen), secondary, quiet, ghost, danger (Cancel
 * booking only), book (the lime Book on the therapist card only).
 *
 * `softDisabled` (D4.2, B3): drawn as disabled and marked aria-disabled, but
 * still pressed: onPress runs, so a form's Continue can show every error and
 * focus the first instead of doing nothing. The caller must not submit then.
 */
export function Button({
  kind = 'primary',
  size = 'md',
  loading = false,
  isDisabled = false,
  softDisabled = false,
  iconStart,
  iconEnd,
  fullWidth = false,
  previewState,
  href,
  className,
  children,
  ...rest
}) {
  const iconSize = size === 'sm' ? 16 : 20;
  const classes = clsx(styles.button, styles[kind], styles[size], fullWidth && styles.full, className);
  // D4.2 (B3): looks disabled, stays pressable (aria-disabled): the press explains what is missing.
  const soft = softDisabled && !isDisabled ? { 'aria-disabled': true } : {};
  const preview = previewState ? { 'data-preview': previewState } : {};
  const content = (
    <>
      <span className={styles.label}>
        {iconStart ? <Icon name={iconStart} size={iconSize} tone="current" /> : null}
        {children}
        {iconEnd ? <Icon name={iconEnd} size={iconSize} tone="current" /> : null}
      </span>
      {loading ? <Spinner size={16} className={styles.spinner} /> : null}
    </>
  );

  if (href) {
    return (
      <AriaLink href={href} isDisabled={isDisabled} className={classes} {...preview} {...rest}>
        {content}
      </AriaLink>
    );
  }
  return (
    <AriaButton
      type="button"
      isDisabled={isDisabled}
      isPending={loading}
      className={classes}
      {...preview}
      {...soft}
      {...rest}
    >
      {content}
    </AriaButton>
  );
}

export default Button;
