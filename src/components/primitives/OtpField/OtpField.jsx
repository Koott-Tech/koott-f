'use client';

import clsx from 'clsx';
import { useId, useRef, useState } from 'react';
import { Input as AriaInput, TextField } from 'react-aria-components';
import { Icon } from '../Icon';
import { fieldStyles } from '../Field';
import styles from './OtpField.module.css';

export const OTP_LENGTH = 6;

const digitsOf = (text) => String(text ?? '').replace(/\D/g, '');

/**
 * The six-box code field (story 1.4; react-aria `TextField` ×6).
 *
 *   <OtpField label="6-digit code" value={code} onChange={setCode} onComplete={verify} />
 *
 * - Typing a digit fills the box and moves to the next one.
 * - Pasting (or the phone's autofill) fills every box from the one it lands in
 *   and puts focus on the last box it filled.
 * - Backspace in an empty box moves back and clears the box before it.
 * - The first box carries `autocomplete="one-time-code"`; every box opens the
 *   numeric keypad (`inputmode="numeric"`).
 *
 * Props: `label` (visible), `value` / `defaultValue` (a string of digits),
 * `onChange(code)`, `onComplete(code)` (all six filled), `errorMessage` +
 * `isInvalid`, `isDisabled`, `autoFocus`, `inputRef` (the first box);
 * `previewState="focus"` for the kit page only.
 */
export function OtpField({
  label,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  errorMessage,
  isInvalid: isInvalidProp,
  isDisabled = false,
  autoFocus = false,
  inputRef,
  previewState,
  className,
}) {
  const [own, setOwn] = useState(() => digitsOf(defaultValue).slice(0, OTP_LENGTH));
  const code = value !== undefined ? digitsOf(value).slice(0, OTP_LENGTH) : own;
  const boxes = useRef([]);
  const labelId = useId();
  const errorId = useId();
  const isInvalid = isInvalidProp ?? Boolean(errorMessage);

  const cells = Array.from({ length: OTP_LENGTH }, (_, i) => code[i] || '');
  const firstEmpty = cells.findIndex((c) => !c);

  const focusBox = (i) => {
    const box = boxes.current[Math.max(0, Math.min(OTP_LENGTH - 1, i))];
    if (box) {
      box.focus();
      box.select?.();
    }
  };

  const commit = (next) => {
    // The code is packed from the left: clearing a box moves the later digits back.
    const text = next.filter(Boolean).join('').slice(0, OTP_LENGTH);
    if (value === undefined) setOwn(text);
    onChange?.(text);
    if (text.length === OTP_LENGTH) onComplete?.(text);
  };

  /** Write `digits` into the boxes from `start`; returns the last box written. */
  const fillFrom = (start, digits) => {
    const next = [...cells];
    let at = start;
    for (const d of digits) {
      if (at >= OTP_LENGTH) break;
      next[at] = d;
      at += 1;
    }
    commit(next);
    return at - 1;
  };

  const handleChange = (i, text) => {
    const typed = digitsOf(text);
    if (!typed) {
      const next = [...cells];
      next[i] = '';
      commit(next);
      return;
    }
    // One new digit over an old one (the box was not selected): keep the new one.
    const old = cells[i];
    const digits = typed.length === 2 && old && typed.includes(old) ? typed.replace(old, '') || old : typed;
    // A digit typed past the first empty box lands in that box.
    const start = firstEmpty === -1 ? i : Math.min(i, firstEmpty);
    const last = fillFrom(start, digits);
    focusBox(digits.length > 1 ? last : last + 1);
  };

  const handlePaste = (i, event) => {
    const digits = digitsOf(event.clipboardData?.getData('text'));
    event.preventDefault();
    if (!digits) return;
    const last = fillFrom(firstEmpty === -1 ? i : Math.min(i, firstEmpty), digits);
    focusBox(last);
  };

  const handleKeyDown = (i, event) => {
    if (event.key === 'Backspace' && !cells[i] && i > 0) {
      event.preventDefault();
      const next = [...cells];
      next[i - 1] = '';
      commit(next);
      focusBox(i - 1);
    } else if (event.key === 'ArrowLeft' && i > 0) {
      event.preventDefault();
      focusBox(i - 1);
    } else if (event.key === 'ArrowRight' && i < OTP_LENGTH - 1) {
      event.preventDefault();
      focusBox(i + 1);
    }
  };

  return (
    <div className={clsx(fieldStyles.field, className)}>
      <span id={labelId} className={fieldStyles.label}>{label}</span>
      <div className={styles.boxes} role="group" aria-labelledby={labelId}>
        {cells.map((digit, i) => (
          <TextField
            key={i}
            aria-label={`Digit ${i + 1} of ${OTP_LENGTH}`}
            aria-describedby={isInvalid ? errorId : undefined}
            value={digit}
            onChange={(text) => handleChange(i, text)}
            isInvalid={isInvalid}
            isDisabled={isDisabled}
            validationBehavior="aria"
            className={styles.cell}
          >
            <AriaInput
              ref={(el) => {
                boxes.current[i] = el;
                if (i === 0 && inputRef) {
                  if (typeof inputRef === 'function') inputRef(el);
                  else inputRef.current = el;
                }
              }}
              className={clsx(fieldStyles.control, styles.box, digit && styles.filled)}
              inputMode="numeric"
              pattern="[0-9]*"
              data-ios-own-size /* heading size: keeps it on iPhone (styles/ios-fields.css) */
              autoComplete={i === 0 ? 'one-time-code' : 'off'}
              autoFocus={autoFocus && i === 0}
              onPaste={(e) => handlePaste(i, e)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              onFocus={(e) => e.target.select()}
              {...(previewState && i === (firstEmpty === -1 ? 0 : firstEmpty) ? { 'data-preview': previewState } : {})}
            />
          </TextField>
        ))}
      </div>
      {isInvalid && errorMessage ? (
        <p id={errorId} className={clsx(fieldStyles.error, styles.error)}>
          <Icon name="alert-circle" size={16} tone="current" />
          <span>{errorMessage}</span>
        </p>
      ) : null}
    </div>
  );
}

export default OtpField;
