'use client';

import clsx from 'clsx';
import { RadioButton, RadioField, RadioGroup as AriaRadioGroup } from 'react-aria-components';
import { FieldDescription, FieldErrorText, FieldLabel } from '../Field';
import choice from '../Field/Choice.module.css';
import styles from './Radio.module.css';

/**
 * A group of radios (story 1.4; react-aria `RadioGroup`). One Tab stop; the
 * arrow keys move the choice.
 *
 *   <RadioGroup label="Session type" value={type} onChange={setType}>
 *     <Radio value="video">Video</Radio>
 *     <Radio value="audio">Audio</Radio>
 *   </RadioGroup>
 *
 * Props: `label` (visible; or `aria-label`), `value` / `defaultValue` /
 * `onChange(value)`, `orientation` (vertical · horizontal), `isDisabled`,
 * `isRequired`, `description`, `errorMessage` + `isInvalid`, `name`.
 */
export function RadioGroup({ label, description, errorMessage, isInvalid, children, className, ...rest }) {
  return (
    <AriaRadioGroup
      className={clsx(choice.group, className)}
      isInvalid={isInvalid ?? Boolean(errorMessage)}
      validationBehavior="aria"
      {...rest}
    >
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <div className={choice.options}>{children}</div>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText>{errorMessage}</FieldErrorText> : null}
    </AriaRadioGroup>
  );
}

/**
 * One radio in a RadioGroup: a 20px circle in a row at least 44 tall.
 * Props: `value` (required), children (the label), `isDisabled`;
 * `previewState="focus"` for the kit page only.
 */
export function Radio({ value, children, isDisabled, previewState, className }) {
  return (
    <RadioField value={value} isDisabled={isDisabled} className={className}>
      <RadioButton className={choice.row} {...(previewState ? { 'data-preview': previewState } : {})}>
        <span className={clsx(choice.mark, styles.circle)}>
          <span className={styles.dot} />
        </span>
        <span>{children}</span>
      </RadioButton>
    </RadioField>
  );
}

export default Radio;
