'use client';

import clsx from 'clsx';
import { CheckboxButton, CheckboxField } from 'react-aria-components';
import { FieldDescription, FieldErrorText } from '../Field';
import { Icon } from '../Icon';
import choice from '../Field/Choice.module.css';
import styles from './Checkbox.module.css';

/**
 * A checkbox (story 1.4; react-aria `CheckboxField` + `CheckboxButton`).
 * The 20px box sits in a row at least 44 tall; the label is the row's text.
 *
 *   <Checkbox isSelected={agree} onChange={setAgree}>Send me session reminders on WhatsApp</Checkbox>
 *
 * Props: children (the label), `isSelected` / `defaultSelected` /
 * `onChange(bool)`, `isDisabled`, `isRequired`, `description`, `errorMessage`
 * + `isInvalid`, `value`, `name`, `inputRef`; `previewState="focus"` for the
 * kit page only.
 */
export function Checkbox({ children, description, errorMessage, isInvalid, previewState, className, ...rest }) {
  return (
    <CheckboxField
      className={clsx(choice.field, className)}
      isInvalid={isInvalid ?? Boolean(errorMessage)}
      validationBehavior="aria"
      {...rest}
    >
      <CheckboxButton className={choice.row} {...(previewState ? { 'data-preview': previewState } : {})}>
        {({ isSelected }) => (
          <>
            <span className={clsx(choice.mark, styles.box)}>
              {isSelected ? <Icon name="check" size={16} tone="current" /> : null}
            </span>
            <span>{children}</span>
          </>
        )}
      </CheckboxButton>
      {description ? <FieldDescription className={choice.error}>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText className={choice.error}>{errorMessage}</FieldErrorText> : null}
    </CheckboxField>
  );
}

export default Checkbox;
