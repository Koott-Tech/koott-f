'use client';

import clsx from 'clsx';
import { Input as AriaInput, TextField } from 'react-aria-components';
import { FieldDescription, FieldErrorText, FieldLabel, fieldStyles } from '../Field';
import { Select } from '../Select';
import styles from './PhoneField.module.css';

/** Country codes offered, India first (most Koott clients are in India or the Gulf). */
export const COUNTRY_CODES = [
  { id: '+91', label: 'India +91', digits: 10 },
  { id: '+971', label: 'UAE +971', digits: 9 },
  { id: '+966', label: 'Saudi Arabia +966', digits: 9 },
  { id: '+974', label: 'Qatar +974', digits: 8 },
  { id: '+965', label: 'Kuwait +965', digits: 8 },
  { id: '+968', label: 'Oman +968', digits: 8 },
  { id: '+973', label: 'Bahrain +973', digits: 8 },
  { id: '+44', label: 'UK +44', digits: 10 },
  { id: '+1', label: 'USA / Canada +1', digits: 10 },
];

/** How many digits a mobile number has after `country` (India: 10). */
export const digitsFor = (country) => COUNTRY_CODES.find((c) => c.id === country)?.digits ?? 10;

/**
 * A mobile number (story 1.4; react-aria `TextField` + `Select`). +91 is
 * preset; the number field is `type="tel"` with `inputmode="tel"`, so phones
 * open the number keypad, and it keeps digits only.
 *
 *   <PhoneField value={phone} onChange={setPhone} country={cc} onCountryChange={setCc} />
 *
 * Props: `label` (default "Mobile number"), `value` / `defaultValue` /
 * `onChange(digits)`, `country` / `defaultCountry` ("+91") /
 * `onCountryChange(code)`, `description`, `errorMessage` + `isInvalid`,
 * `isDisabled`, `inputRef` (the number input, for focusing the first error);
 * `codes` (the country codes offered, `{ id, label }`; COUNTRY_CODES by default:
 * Personal details passes its own ten, story 5.1); `previewState="focus"` for the
 * kit page only. Check the length with `digitsFor(country)`.
 */
export function PhoneField({
  label = 'Mobile number',
  value,
  defaultValue,
  onChange,
  country,
  defaultCountry = '+91',
  onCountryChange,
  description,
  errorMessage,
  isInvalid,
  isDisabled = false,
  placeholder = '98765 43210',
  codes = COUNTRY_CODES,
  inputRef,
  previewState,
  className,
  ...rest
}) {
  const invalid = isInvalid ?? Boolean(errorMessage);
  const onlyDigits = (text) => text.replace(/\D/g, '').slice(0, 15);
  return (
    <TextField
      className={clsx(fieldStyles.field, className)}
      value={value}
      defaultValue={defaultValue}
      onChange={(text) => onChange?.(onlyDigits(text))}
      isInvalid={invalid}
      isDisabled={isDisabled}
      validationBehavior="aria"
      type="tel"
      autoComplete="tel-national"
      {...rest}
    >
      <FieldLabel>{label}</FieldLabel>
      <div className={styles.row}>
        <Select
          aria-label="Country code"
          items={codes}
          {...(country !== undefined ? { selectedKey: country } : { defaultSelectedKey: defaultCountry })}
          onSelectionChange={(key) => onCountryChange?.(key)}
          valueText={(item) => item.id}
          isDisabled={isDisabled}
          isInvalid={invalid}
          className={styles.country}
        />
        <AriaInput
          ref={inputRef}
          inputMode="tel"
          placeholder={placeholder}
          className={fieldStyles.control}
          {...(previewState ? { 'data-preview': previewState } : {})}
        />
      </div>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
      {errorMessage ? <FieldErrorText>{errorMessage}</FieldErrorText> : null}
    </TextField>
  );
}

export default PhoneField;
