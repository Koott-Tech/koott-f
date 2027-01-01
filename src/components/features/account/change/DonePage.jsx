'use client';

/**
 * A change that went through, as a full page over the screen (1 Jan 2027 design; Figma
 * 7.9b "Session moved", 7.14b "Jalita is your therapist"): the same calm page as Booked,
 * with Koott's clover over the ticket. Its close button, Esc and Back close it; View session
 * goes to the session's page, or only closes where that is the page underneath.
 *
 *   <DonePage isOpen kind="moved" session={s} slot={slot} timeZone={tz} onClose={…} />
 *   <DonePage isOpen kind="switched" session={s} slot={slot} therapist={t} … />
 *
 * `session` is the session as it was before the change; `slot` the start it has now.
 */

import { useEffect, useId, useRef } from 'react';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Copy, SizedIcon, shortRef } from '@/components/composites/SessionCard';
import { sheetManager } from '@/components/primitives/Sheet/sheetManager';
import { Sky } from '@/components/features/booking/look/Sky';
import { clinicName, dayText, kindText } from '@/components/features/booking/sessionWords';
import { inr, zoneLabel } from '@/lib/format';
import { useOverlayHold } from '@/lib/openOverlays';
import { LAYER } from '@/lib/pressOutside';
import { IST } from '@/lib/sessionClock';
import { timeLabel } from '@/lib/sessionSlots';
import { firstNameOf } from '../sessionData';
import { initials, minutesOf, nameOf, photoOf, placeOf, startOf } from '../shared';
import { slotKindOf } from './changeRules';
import s from './DonePage.module.css';

const MEET = <Image src="/design/booking4/google-meet.svg" alt="" width={20} height={16} style={{ width: 20, height: 16 }} unoptimized />;

function Cell({ label, icon, value, sub }) {
  return (
    <div className={s.cell}>
      <dt className={s.label}>{label}</dt>
      <dd className={s.value}>{icon}{value}</dd>
      {sub ? <dd className={s.sub}>{sub}</dd> : null}
    </div>
  );
}

export function DonePage({ isOpen, kind, session, slot, therapist, timeZone = IST, onClose }) {
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  useOverlayHold(isOpen);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  // One of the page's layers, as the sheet before it was: Back closes it.
  useEffect(() => (isOpen ? sheetManager.open(id, () => closeRef.current()) : undefined), [isOpen, id]);

  const moved = kind === 'moved';
  const who = moved ? session.psychologist : therapist;
  const name = therapist?.name || nameOf(who) || 'Your therapist';
  const first = firstNameOf(who) || 'Your therapist';
  const was = startOf(session);
  const at = new Date(slot.startsAt);
  const sameTime = Boolean(was) && was.getTime() === at.getTime();
  const wasDay = was ? dayText(was, timeZone) : '';
  const wasTime = was ? timeLabel(was, timeZone) : '';
  const zone = zoneLabel(timeZone, at);
  const minutes = `${minutesOf(session)} minutes`;
  const place = placeOf(session);
  const title = moved ? 'Session moved' : `${first} is your therapist`;
  const line = moved ? `${first} knows too` : sameTime ? 'Same time, same plan' : 'Your new link is on its way';
  const photo = photoOf(who);
  const page = `/profile/sessions/${session.id}`;

  const view = () => {
    onClose();
    if (pathname !== page) router.push(page);
  };

  return (
    <ModalOverlay isOpen={isOpen} onOpenChange={(open) => { if (!open) onClose(); }} {...LAYER} className={s.screen} data-change-done={kind}>
      <Modal className={s.modal}>
        <Dialog className={s.stage}>
          <Sky scene="ticket" />
          <button type="button" className={s.close} aria-label="Close" onClick={onClose}><SizedIcon name="x-close" size={18} /></button>
          <div className={s.ticket} data-ticket="">
            <span className={s.mark} aria-hidden="true">
              <Image src="/design/koott/done-mark.svg" alt="" width={126} height={130} style={{ width: 125.843, height: 130.075, maxWidth: 'none' }} unoptimized />
            </span>
            <div className={s.head}>
              <Heading slot="title" level={2} className={s.title}>{title}</Heading>
              <p className={s.line}>{line}</p>
            </div>
            <span className={s.tear} aria-hidden="true" />
            <div className={s.mid}>
              <div className={s.who}>
                {photo
                  ? <Image className={`${s.photo} ${moved ? '' : s.round}`} src={photo} alt="" width={48} height={48} style={{ width: 48, height: 48 }} unoptimized />
                  : <span className={`${s.photo} ${s.initials} ${moved ? '' : s.round}`} aria-hidden="true">{initials(name)}</span>}
                <span className={s.whoText}>
                  <span className={s.name}>{name}</span>
                  {who?.designation ? <span className={s.role}>{who.designation}</span> : null}
                </span>
              </div>
              <dl className={s.cells}>
                <Cell label="Date" value={dayText(at, timeZone)} sub={!sameTime && wasDay ? `Was ${wasDay}` : ''} />
                <Cell label="Time" value={`${timeLabel(at, timeZone)} ${zone}`} sub={moved && wasTime ? `Was ${wasTime}` : minutes} />
                {place.inPerson
                  ? <Cell label="Place" value={clinicName(place.address)} sub="In person" />
                  : <Cell label="Meet on" icon={MEET} value="Google Meet" sub="Video call" />}
                <Cell label="Session" value={kindText(slotKindOf(session)).value} sub={moved ? minutes : ''} />
              </dl>
            </div>
            <span className={s.tear} aria-hidden="true" />
            <dl className={s.end}>
              <div>
                <dt className={s.endLabel}>Booking ID</dt>
                <dd className={s.endValue}>{shortRef(session.id)}<span className={s.copy}><Copy value={String(session.id)} label="Copy the booking id" /></span></dd>
              </div>
              <div className={s.right}>
                <dt className={s.endLabel}>{moved ? 'Moving fee' : 'Paid today'}</dt>
                <dd className={`${s.endValue} ${moved ? s.free : ''}`}>{moved ? 'Free' : inr(0)}</dd>
              </div>
            </dl>
          </div>
          <div className={s.foot}><button type="button" className={s.view} onClick={view}>View session</button></div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}

export default DonePage;
