'use client';

import { Sheet } from '@/components/primitives/Sheet';
import { BOOKING_ZONES, zoneOffset } from '@/lib/bookingZones';
import s from './Sheets.module.css';

/** The time zone the times are shown in (B5): one list, IST first. Booking stays in IST. */
export function ZoneSheet({ open, onClose, zoneId, onPick }) {
  return (
    <Sheet isOpen={open} onOpenChange={(o) => { if (!o) onClose(); }} title="Time zone" description="Times are shown in this zone. Your session is booked at the same moment whichever you choose.">
      <div className={s.zones} role="group" aria-label="Time zones">
        {BOOKING_ZONES.map((z) => (
          <button key={z.id} type="button" className={s.zone} aria-pressed={z.id === zoneId} onClick={() => onPick(z.id)}>
            <span>{z.name}{z.id === 'IST' ? ' (IST)' : ''}</span>
            <span className={s.offset}>{zoneOffset(z.tz)}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export default ZoneSheet;
