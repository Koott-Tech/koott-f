'use client';

import { Sheet } from '@/components/primitives/Sheet';
import s from './HowManySheet.module.css';

const FOUND = [['8', '50%'], ['26', '75%']];

/** "How many?" on the plan step (Figma 10901:8527): what is known about how many sessions help. */
export function HowManySheet({ open, onClose, firstName }) {
  return (
    <Sheet
      isOpen={open} onOpenChange={(o) => { if (!o) onClose(); }}
      title="How many sessions do I need?" description="How many people felt measurably better."
      footer={<button type="button" className={s.done} onClick={onClose}>Got it</button>}
    >
      <div className={s.tiles}>
        {FOUND.map(([sessions, share]) => (
          <div key={sessions} className={s.tile}>
            <i className={s.bar} data-after={sessions} aria-hidden="true" />
            <strong>About {share}</strong>
            <span>after {sessions} sessions</span>
          </div>
        ))}
      </div>
      <dl className={s.rows}>
        <div><dt>1 session</dt><dd>Meet {firstName || 'your therapist'} and see if it fits</dd></div>
        <div><dt>3 sessions</dt><dd>Agree on a goal and start</dd></div>
        <div><dt>6 or 9 sessions</dt><dd>Give change time to settle</dd></div>
      </dl>
      <p className={s.source}>Howard and others, 1986. 2,431 patients.</p>
    </Sheet>
  );
}

export default HowManySheet;
