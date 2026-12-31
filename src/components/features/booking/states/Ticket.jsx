'use client';

import Image from 'next/image';
import { Copy } from '@/components/composites/SessionCard';
import { refOf } from '@/components/features/account/shared';
import { timeLabel } from '@/lib/sessionSlots';
import { dayText, kindText, meetText } from '../sessionWords';
import s from './Booked.module.css';

function Cell({ label, value, sub }) {
  return (
    <div className={s.cell}>
      <dt className={s.label}>{label}</dt>
      <dd className={s.value}>{value}</dd>
      {sub ? <dd className={s.sub}>{sub}</dd> : null}
    </div>
  );
}

const Tear = () => <span className={s.tear} aria-hidden="true" />;

/**
 * The booked session as a ticket (31 Dec design; Figma 10903:8065 a video session,
 * 10903:8124 in person). A part whose data is not given is left out: /payment/success knows
 * less than the booking flow.
 *
 * The booking ID is the one Session details shows (the id's first block); the copy button
 * copies the whole id, as there. `paid` is the text at the foot's right: what was charged,
 * or "From your pack".
 */
export function Ticket({
  name, photo, role, startsAt, tz, zoneShort = '', minutes, place, mode, address, kind, number, total, single,
  sessionId, paid, headingRef, className = '',
}) {
  const meet = meetText({ place, mode, address });
  const inPerson = place === 'in_person';
  const initials = String(name || '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const count = total > 1 && number ? `${number} of ${total} sessions` : single || '';
  return (
    <section className={`${s.ticket} ${className}`} aria-labelledby="booked-heading" data-ticket="">
      <div className={s.head}>
        <h1 className={s.h} id="booked-heading" ref={headingRef} tabIndex={-1}>You’re booked</h1>
        <p className={s.p}>{inPerson ? 'We’ve sent the address on WhatsApp' : 'Your link is on its way to WhatsApp'}</p>
      </div>
      {startsAt || name ? (
        <>
          <Tear />
          <div className={s.mid}>
            {name ? (
              <div className={s.who}>
                {photo
                  ? <Image className={s.photo} src={photo} alt="" width={48} height={48} style={{ width: 48, height: 48 }} unoptimized />
                  : <span className={`${s.photo} ${s.initials}`} aria-hidden="true">{initials}</span>}
                <span className={s.whoText}>
                  <span className={s.name}>{name}</span>
                  {role ? <span className={s.role}>{role}</span> : null}
                </span>
              </div>
            ) : null}
            <dl className={s.cells}>
              {startsAt ? (
                <>
                  <Cell label="Date" value={dayText(startsAt, tz)} />
                  <Cell label="Time" value={`${timeLabel(startsAt, tz)} ${zoneShort}`.trim()} sub={minutes ? `${minutes} minutes` : ''} />
                </>
              ) : null}
              <Cell label={inPerson ? 'Place' : meet.label} value={meet.value} sub={meet.detail} />
              {kind ? <Cell label="Session" value={kindText(kind, minutes).value} sub={count} /> : null}
            </dl>
          </div>
        </>
      ) : null}
      {sessionId || paid ? (
        <>
          <Tear />
          <dl className={s.end}>
            {sessionId ? (
              <div className={s.endCell}>
                <dt className={s.endLabel}>Booking ID</dt>
                <dd className={s.endValue}>{refOf(sessionId)}<span className={s.copy}><Copy value={String(sessionId)} label="Copy the booking id" /></span></dd>
              </div>
            ) : <span />}
            {paid ? (
              <div className={`${s.endCell} ${s.isRight}`}>
                <dt className={s.endLabel}>Paid</dt>
                <dd className={s.endValue}>{paid}</dd>
              </div>
            ) : null}
          </dl>
        </>
      ) : null}
    </section>
  );
}

export default Ticket;
