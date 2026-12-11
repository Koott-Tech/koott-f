'use client';

import clsx from 'clsx';
import { TextArea as AriaTextArea, TextField } from 'react-aria-components';
import { FieldDescription, FieldErrorText, FieldLabel, fieldStyles } from '../Field';
import styles from './TextArea.module.css';

/**
 * A multi-line text field (story 1.4; react-aria `TextField` + `TextArea`).
 * Same look and props as Input, at least 120 tall, resizable up and down.
 *
 *   <TextArea label="Anything you'd like us to know?" value={note} onChange={setNote} />
 *
 * Props: `label`, `description`, `errorMessage` + `isInvalid`, `isDisabled`,
 * `value` / `defaultValue` / `onChange(text)`, `placeholder`, `rows`,
 * `inputRef`; `previewState="focus"` for the kit page only.
 */
export function TextArea({
  label,
  description,
  errorMessage,
  isInvalid,
  placeholder,
  rows = 4,
  inputRef,
  previewState,
  className,
  ...rest
}) {
  return (
    <TextField
      className={clsx(fieldStyles.field, className)}
      isInvalid={isInvalid ?? Boolean(errorMessage)}
      validationBehavior="aria"
      {...rest}
    >
      <FieldLabel>{label}</FieldLabel>
      <AriaTextArea
        ref={inputRef}
        rows={rows}
        placeholder={placeholder}
        className={clsx(fieldStyles.control, styles.textArea)}
        {...(previewState ? { 'data-preview': previewState } : {})}
      />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText>{errorMessage}</FieldErrorText> : null}
    </TextField>
  );
}

export default TextArea;
