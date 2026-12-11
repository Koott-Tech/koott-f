'use client';

import clsx from 'clsx';
import { useState } from 'react';
import { Radio, RadioGroup } from 'react-aria-components';
import { ICONS } from '../Icon';
import styles from './Stars.module.css';

const Star = ICONS['star-01'];
const COUNT = 5;

function Glyph({ on, size }) {
  return (
    <Star
      size={size}
      color="currentColor"
      strokeWidth={on ? 2 : 1.8}
      fill={on ? 'currentColor' : 'none'}
      className={on ? styles.on : styles.off}
      aria-hidden="true"
      focusable="false"
    />
  );
}

/**
 * Star rating (story 1.3).
 *
 * Display (14): `<Stars value={4.9} />` shows five stars and the number ("4.9"),
 * since a rating always shows its number (EXPERIENCE › Accessibility floor).
 *
 * Input (22 or 32), a react-aria `RadioGroup` (arrow keys move, one Tab stop):
 *   <Stars input label="Rate your session" value={rating} onChange={setRating} size={32} />
 */
export function Stars({ value = 0, input = false, label, onChange, defaultValue, size, showValue = true, isDisabled, className }) {
  if (input) {
    return (
      <StarsInput
        label={label}
        value={value || undefined}
        defaultValue={defaultValue}
        onChange={onChange}
        size={size || 32}
        isDisabled={isDisabled}
        className={className}
      />
    );
  }
  const rounded = Math.round(value);
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return (
    <span className={clsx(styles.display, className)}>
      <span className={styles.row} role="img" aria-label={`${shown} out of ${COUNT} stars`}>
        {Array.from({ length: COUNT }, (_, i) => (
          <Glyph key={i} on={i < rounded} size={size || 14} />
        ))}
      </span>
      {showValue ? <span className={styles.value} aria-hidden="true">{shown}</span> : null}
    </span>
  );
}

function StarsInput({ label, value, defaultValue, onChange, size, isDisabled, className }) {
  if (!label) throw new Error('Stars input needs a label (it is a radio group)');
  const [own, setOwn] = useState(defaultValue ? String(defaultValue) : null);
  const [hover, setHover] = useState(0);
  const current = value !== undefined ? String(value) : own;
  const chosen = Number(current) || 0;
  const lit = hover || chosen;
  return (
    <RadioGroup
      aria-label={label}
      orientation="horizontal"
      value={current}
      isDisabled={isDisabled}
      onChange={(v) => {
        if (value === undefined) setOwn(v);
        onChange?.(Number(v));
      }}
      className={clsx(styles.input, className)}
    >
      {Array.from({ length: COUNT }, (_, i) => {
        const n = i + 1;
        return (
          <Radio
            key={n}
            value={String(n)}
            aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
            className={styles.option}
            onHoverStart={() => setHover(n)}
            onHoverEnd={() => setHover(0)}
          >
            <Glyph on={n <= lit} size={size} />
          </Radio>
        );
      })}
    </RadioGroup>
  );
}

export default Stars;
