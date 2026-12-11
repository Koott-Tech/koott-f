'use client';

import clsx from 'clsx';
import { ToggleButton, ToggleButtonGroup } from 'react-aria-components';
import { Icon } from '../Icon';
import styles from './Chip.module.css';

/**
 * A selectable chip (story 1.3; react-aria `ToggleButton`). Inside a ChipGroup
 * it takes part in the group's selection; alone it toggles itself.
 *
 *   <ChipGroup aria-label="Concern" selectionMode="single" defaultSelectedKeys={['any']}>
 *     <Chip id="any">Any</Chip>
 *     <Chip id="anxiety" icon="heart">Anxiety</Chip>
 *   </ChipGroup>
 *
 * Selected: the mint fill and the 1.5px brand ring, plus a check and a
 * SemiBold label so the state never rests on the ring alone (CX-2).
 * `quiet` is the filter "More" chip's quiet fill.
 */
export function Chip({ id, icon, quiet = false, previewState, className, children, ...rest }) {
  return (
    <ToggleButton
      id={id}
      className={clsx(styles.chip, quiet && styles.quiet, className)}
      {...(previewState ? { 'data-preview': previewState } : {})}
      {...rest}
    >
      {({ isSelected }) => (
        <>
          {isSelected ? (
            <Icon name="check" size={16} tone="current" className={styles.check} />
          ) : icon ? (
            <Icon name={icon} size={16} tone="current" />
          ) : null}
          {children}
        </>
      )}
    </ToggleButton>
  );
}

/**
 * A row of chips with single or multiple selection (react-aria
 * `ToggleButtonGroup`). One Tab stop; the arrow keys move between chips.
 * Needs `aria-label` (or `aria-labelledby`).
 *
 *   selectionMode="single" | "multiple", selectedKeys / defaultSelectedKeys, onSelectionChange
 */
export function ChipGroup({ selectionMode = 'single', className, children, ...rest }) {
  return (
    <ToggleButtonGroup selectionMode={selectionMode} className={clsx(styles.group, className)} {...rest}>
      {children}
    </ToggleButtonGroup>
  );
}

export default Chip;
