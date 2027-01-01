'use client';

import Image from 'next/image';
import { Icon } from '@/components/primitives/Icon';
import { BookingSheet } from './BookingSheet';
import s from './PaySheets.module.css';

export const MEET_WAYS = [
  ['video', 'Video call', 'Google Meet link on WhatsApp', 'meet'],
  ['audio', 'Audio call', 'No camera needed', 'phone'],
  ['chat', 'Chat', 'Type instead of talking', 'message-text-circle-01'],
];

/**
 * "How would you like to meet?" (1 Jan 2027 design; Figma 10902:8733), from the pencil of Meet on
 * in Review. Video is chosen beforehand; a tap is the answer: onPick(mode) sets it and
 * closes the sheet.
 */
export function MeetOnSheet({ open, onClose, mode, onPick }) {
  return (
    <BookingSheet isOpen={open} onClose={onClose} title="How would you like to meet?">
      <div className={s.ways} role="group" aria-label="How would you like to meet?">
        {MEET_WAYS.map(([key, label, sub, icon]) => (
          <button key={key} type="button" className={s.way} aria-pressed={mode === key} onClick={() => onPick(key)}>
            {icon === 'meet'
              ? <Image src="/design/booking4/google-meet.svg" alt="" width={22} height={18} style={{ width: 22, height: 17.6 }} unoptimized />
              : <Icon name={icon} size={20} tone="current" />}
            <span className={s.wayText}>
              <span className={s.wayLabel}>{label}</span>
              <span className={s.waySub}>{sub}</span>
            </span>
            {mode === key ? <span className={s.picked}><Icon name="check" size={16} tone="current" /></span> : null}
          </button>
        ))}
      </div>
    </BookingSheet>
  );
}

export default MeetOnSheet;
