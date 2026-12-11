'use client';

import clsx from 'clsx';
import { SwitchButton, SwitchField } from 'react-aria-components';
import { FieldDescription } from '../Field';
import choice from '../Field/Choice.module.css';
import styles from './Switch.module.css';

/**
 * An on/off switch (story 1.4; react-aria `SwitchField` + `SwitchButton`), for
 * a setting that applies at once (no Save). 36×20 track in a row at least 44
 * tall.
 *
 *   <Switch isSelected={reminders} onChange={setReminders}>Session reminders</Switch>
 *
 * Props: children (the label), `isSelected` / `defaultSelected` /
 * `onChange(bool)`, `isDisabled`, `description`, `isInvalid` (draws the error
 * border; a switch takes effect at once, so it has no error text);
 * `previewState="focus"` for the kit page only.
 */
export function Switch({ children, description, isInvalid, previewState, className, ...rest }) {
  return (
    <SwitchField className={clsx(choice.field, className)} {...rest}>
      <SwitchButton
        className={choice.row}
        {...(isInvalid ? { 'data-invalid': true } : {})}
        {...(previewState ? { 'data-preview': previewState } : {})}
      >
        <span className={clsx(choice.mark, styles.track)}>
          <span className={styles.thumb} />
        </span>
        <span>{children}</span>
      </SwitchButton>
      {description ? <FieldDescription className={choice.error}>{description}</FieldDescription> : null}
    </SwitchField>
  );
}

export default Switch;
