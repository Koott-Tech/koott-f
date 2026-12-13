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
 *
 * Story 3.4 (the login sheet) adds, each off by default so every other use is
 * unchanged: `length` (boxes; 6 unless a test mode sends a shorter code),
 * `hideLabel` (the label still names the group but is not drawn, where the
 * screen's heading says it), `restartOnType` (while true, the next digit typed
 * or pasted starts a fresh code from the first box: a wrong code stays on
 * screen until the visitor types again), `isReadOnly` (keystrokes ignored, the
 * look unchanged: while the code is checked) and `errorLive` (the error is a
 * `role="alert"`, so it is read out when it appears).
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
  length = OTP_LENGTH,
  hideLabel = false,
  restartOnType = false,
  isReadOnly = false,
  errorLive = false,
}) {
  const LEN = length;
  const [own, setOwn] = useState(() => digitsOf(defaultValue).slice(0, LEN));
  const code = value !== undefined ? digitsOf(value).slice(0, LEN) : own;
  const boxes = useRef([]);
  const labelId = useId();
  const errorId = useId();
  const isInvalid = isInvalidProp ?? Boolean(errorMessage);

  const cells = Array.from({ length: LEN }, (_, i) => code[i] || '');
  const firstEmpty = cells.findIndex((c) => !c);

  const focusBox = (i) => {
    const box = boxes.current[Math.max(0, Math.min(LEN - 1, i))];
    if (box) {
      box.focus();
      box.select?.();
    }
  };

  const commit = (next) => {
    // The code is packed from the left: clearing a box moves the later digits back.
    const text = next.filter(Boolean).join('').slice(0, LEN);
    if (value === undefined) setOwn(text);
    onChange?.(text);
    if (text.length === LEN) onComplete?.(text);
  };

  /** Write `digits` into the boxes from `start`; returns the last box written. */
  const fillFrom = (start, digits, base = cells) => {
    const next = [...base];
    let at = start;
    for (const d of digits) {
      if (at >= LEN) break;
      next[at] = d;
      at += 1;
    }
    commit(next);
    return at - 1;
  };

  /** restartOnType: what was typed starts a fresh code in the first box. */
  const restart = (digits) => {
    const last = fillFrom(0, digits, Array(LEN).fill(''));
    focusBox(digits.length > 1 ? last : last + 1);
  };

  const handleChange = (i, text) => {
    if (isReadOnly) return;
    const typed = digitsOf(text);
    if (restartOnType && typed) {
      // The box held an old digit: the new one is what differs from it.
      const old = cells[i];
      restart(typed.length === 2 && old && typed.includes(old) ? typed.replace(old, '') || old : typed);
      return;
    }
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
    if (!digits || isReadOnly) return;
    if (restartOnType) {
      restart(digits);
      return;
    }
    const last = fillFrom(firstEmpty === -1 ? i : Math.min(i, firstEmpty), digits);
    focusBox(last);
  };

  const handleKeyDown = (i, event) => {
    if (event.key === 'Backspace' && isReadOnly) {
      event.preventDefault();
    } else if (event.key === 'Backspace' && !cells[i] && i > 0) {
      event.preventDefault();
      const next = [...cells];
      next[i - 1] = '';
      commit(next);
      focusBox(i - 1);
    } else if (event.key === 'ArrowLeft' && i > 0) {
      event.preventDefault();
      focusBox(i - 1);
    } else if (event.key === 'ArrowRight' && i < LEN - 1) {
      event.preventDefault();
      focusBox(i + 1);
    }
  };

  return (
    <div className={clsx(fieldStyles.field, className)}>
      <span id={labelId} className={clsx(fieldStyles.label, hideLabel && styles.hiddenLabel)}>{label}</span>
      <div className={styles.boxes} role="group" aria-labelledby={labelId}>
        {cells.map((digit, i) => (
          <TextField
            key={i}
            aria-label={`Digit ${i + 1} of ${LEN}`}
            aria-describedby={isInvalid ? errorId : undefined}
            value={digit}
            onChange={(text) => handleChange(i, text)}
            isInvalid={isInvalid}
            isDisabled={isDisabled}
            isReadOnly={isReadOnly}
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
        <p id={errorId} className={clsx(fieldStyles.error, styles.error)} {...(errorLive ? { role: 'alert' } : {})}>
          <Icon name="alert-circle" size={16} tone="current" />
          <span>{errorMessage}</span>
        </p>
      ) : null}
    </div>
  );
}

export default OtpField;
