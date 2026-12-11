'use client';

import clsx from 'clsx';
import { FieldError, Label, Text } from 'react-aria-components';
import { Icon } from '../Icon';
import styles from './Field.module.css';

/**
 * The pieces every field shares (story 1.4), used inside a react-aria field
 * (TextField, Select, RadioGroup, CheckboxField ...), which wires the ids:
 *
 *   <FieldLabel>Mobile number</FieldLabel>       the visible label (always shown)
 *   <FieldDescription>We'll send a code.</FieldDescription>
 *   <FieldErrorText>{errorMessage}</FieldErrorText>
 *
 * FieldErrorText renders only while the field is invalid, sits under it, and
 * react-aria adds its id to the control's `aria-describedby`.
 */
export function FieldLabel({ className, ...rest }) {
  return <Label className={clsx(styles.label, className)} {...rest} />;
}

export function FieldDescription({ className, ...rest }) {
  return <Text slot="description" className={clsx(styles.description, className)} {...rest} />;
}

export function FieldErrorText({ className, children, ...rest }) {
  return (
    <FieldError className={clsx(styles.error, className)} {...rest}>
      {(validation) => (
        <>
          <Icon name="alert-circle" size={16} tone="current" />
          <span>{children ?? validation.validationErrors.join(' ')}</span>
        </>
      )}
    </FieldError>
  );
}

/** The shared class names: `field` (the column), `control` (the input look), `label`, `error`. */
export const fieldStyles = styles;
