'use client';

import clsx from 'clsx';
import { Button as AriaButton } from 'react-aria-components';
import { Icon } from '../Icon';
import { Spinner } from '../Spinner';
import styles from './IconButton.module.css';

export const ICON_BUTTON_SIZES = ['md', 'sm'];
export const ICON_BUTTON_TONES = ['quiet', 'glass'];

/**
 * An icon-only round button (story 1.3; react-aria `Button`). It must have a
 * name: `aria-label` (or `aria-labelledby`), or it throws.
 *
 *   <IconButton icon="arrow-left" aria-label="Back" onPress={back} />
 *   <IconButton icon="x-close" aria-label="Close" tone="glass" size="sm" />   on a dark hero or media
 *
 * Sizes: md 40, sm 36; the hit area is at least 44 either way.
 */
export function IconButton({ icon, size = 'md', tone = 'quiet', loading = false, previewState, className, ...rest }) {
  const name = rest['aria-label'] || rest['aria-labelledby'];
  if (!name || !String(name).trim()) {
    throw new Error(`IconButton "${icon}" needs an accessible name: pass aria-label (EXPERIENCE › Accessibility floor)`);
  }
  return (
    <AriaButton
      type="button"
      isPending={loading}
      className={clsx(styles.iconButton, styles[size], styles[tone], className)}
      {...(previewState ? { 'data-preview': previewState } : {})}
      {...rest}
    >
      {loading ? <Spinner size={16} /> : <Icon name={icon} size={20} tone="current" />}
    </AriaButton>
  );
}

export default IconButton;
