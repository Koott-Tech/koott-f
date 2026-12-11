'use client';

import clsx from 'clsx';
import { Input as AriaInput, TextField } from 'react-aria-components';
import { FieldDescription, FieldErrorText, FieldLabel, fieldStyles } from '../Field';

/**
 * A text field (story 1.4; react-aria `TextField`). The label is always
 * visible; an error shows under the field and is linked by `aria-describedby`.
 * The text is 16px, so iOS does not zoom on focus.
 *
 *   <Input label="Your name" value={name} onChange={setName} autoComplete="name" />
 *   <Input label="Email" type="email" isInvalid errorMessage="Enter an email like name@example.com." />
 *
 * Props: `label` (required), `description`, `errorMessage` + `isInvalid`,
 * `isDisabled`, `isRequired`, `value` / `defaultValue` / `onChange(text)`,
 * `type`, `inputMode`, `autoComplete`, `placeholder`, `name`, `inputRef`
 * (the <input>, for focusing the first error). `previewState="focus"` is for
 * the kit page only.
 */
export function Input({
  label,
  description,
  errorMessage,
  isInvalid,
  placeholder,
  inputRef,
  previewState,
  className,
  inputClassName,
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
      <AriaInput
        ref={inputRef}
        placeholder={placeholder}
        className={clsx(fieldStyles.control, inputClassName)}
        {...(previewState ? { 'data-preview': previewState } : {})}
      />
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText>{errorMessage}</FieldErrorText> : null}
    </TextField>
  );
}

export default Input;
