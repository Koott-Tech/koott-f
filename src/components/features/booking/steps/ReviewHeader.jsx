'use client';

import { Icon } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import s from './Review.module.css';

/** "Held 9:48": blue in its last minute; nothing blinks. No hold, no pill. */
export function HeldPill({ left }) {
  if (!left) return null;
  return (
    <span className={s.held} role="timer" aria-label={`Your time is held for ${left}`} data-held={/^0:/.test(left) ? 'ending' : ''}>
      <Icon name="clock" size={16} tone="current" />
      <span>Held <span className={s.heldTime}>{left}</span></span>
    </span>
  );
}

/** Review's top bar (Figma 10902:8371): the white back button, the page's title in the middle, the held time. */
export function ReviewHeader({ onBack, title, headingRef, heldLeft }) {
  return (
    <div className={s.top} data-step-header="">
      <IconButton icon="chevron-left" aria-label="Back" onPress={onBack} className={s.back} />
      <h1 ref={headingRef} tabIndex={-1} className={s.topTitle}>{title}</h1>
      <span className={s.topEnd}><HeldPill left={heldLeft} /></span>
    </div>
  );
}

export default ReviewHeader;
