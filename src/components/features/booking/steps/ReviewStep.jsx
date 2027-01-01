'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Icon } from '@/components/primitives/Icon';
import { inr } from '@/lib/format';
import { SESSION_MINUTES, dateLabel } from '@/lib/sessionSlots';
import { kindText, meetText, planText, whenText } from '../sessionWords';
import s from './Review.module.css';

const MEET = '/design/booking4/google-meet.svg';

/** "Use by 30 Mar 2027": a pack bought now, its days from the package. */
function lastDay(days, tz, now) {
  if (!(days > 0)) return '';
  return `Use by ${dateLabel(new Date(now + days * 864e5).toISOString(), tz, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

/** One of the card's four parts: a label with its pencil, the value and a line under it. The whole part is the button. */
function Part({ label, value, sub, icon, onEdit }) {
  const inside = (
    <>
      <span className={s.partLabel}>
        {label}
        {onEdit ? <Icon name="pencil-01" size={16} tone="current" className={s.pencil} /> : null}
      </span>
      <span className={s.partValue}>
        {icon === 'meet' ? <Image src={MEET} alt="" width={20} height={16} style={{ width: 20, height: 16 }} unoptimized /> : null}
        {icon && icon !== 'meet' ? <Icon name={icon} size={16} tone="current" /> : null}
        <span>{value}</span>
      </span>
      {sub ? <span className={s.partSub}>{sub}</span> : null}
    </>
  );
  return onEdit
    ? <button type="button" className={s.part} aria-label={`${label}: ${value}${sub ? `, ${sub}` : ''}. Change`} onClick={onEdit}>{inside}</button>
    : <div className={s.part}>{inside}</div>;
}

const Line = ({ label, value, saving = false }) => (
  <div className={saving ? `${s.line} ${s.saving}` : s.line}><span>{label}</span><span className={s.amount}>{value}</span></div>
);

/**
 * Review and pay (1 Jan 2027 design; Figma 10902:8371, 8451 to 9243): one card with the
 * therapist and four parts (When, Session, Meet on or Where, Plan), each with a pencil that
 * opens its sheet; then the bill, with the "You're saving" band; then "Add a coupon".
 *
 * A session of a package already held (10902:9172) has nothing to pay: the bill says so,
 * there is no coupon, and only the time can still change (koott-b takes no other choice
 * for it). GST keeps its line when it applies. `coupon` is the code kept; while it is
 * checked again for another plan (H89) its line says so and the bill carries none.
 * `onChangeTherapist` opens the list of therapists (11001:10342); left out, no pencil by the name.
 * `pack` is { number, total, left } of a held package, `left` after this session.
 */
export function ReviewStep({
  name, photo, role, initials,
  kind, minutes = SESSION_MINUTES[kind] || 50, plan, pkgMode, pack,
  slot, tz, zone, sessionPlace, sessionMode, clinicAddress,
  bill, coupon, couponNote = '', onCoupon, onRemoveCoupon, onEdit, onChangeTherapist,
}) {
  const [now] = useState(() => Date.now());
  const sessions = bill.sessions;
  const meet = meetText({ place: sessionPlace, mode: sessionMode, address: clinicAddress });
  const bought = planText(sessions, String(kind || '').startsWith('psychiatry'));
  let planPart = { value: 'Not chosen yet', sub: '' };
  if (pkgMode) planPart = { value: pack?.number && pack.total > 1 ? `Session ${pack.number} of ${pack.total}` : '1 session', sub: 'From your pack' };
  else if (plan) planPart = { value: bought, sub: sessions > 1 ? lastDay(Number(plan.validity_days) || 0, tz, now) : `${minutes} minutes` };
  const edit = (what) => (pkgMode ? undefined : () => onEdit(what));

  return (
    <>
      <section className={s.card} aria-label="Your session" data-review-card="">
        <div className={s.who}>
          {photo
            ? <Image className={s.photo} src={photo} alt="" width={56} height={56} style={{ width: 56, height: 56 }} unoptimized />
            : <span className={`${s.photo} ${s.initials}`} aria-hidden="true">{initials}</span>}
          <span className={s.whoText}>
            <span className={s.name}>{name}</span>
            {role ? <span className={s.role}>{role}</span> : null}
          </span>
          {onChangeTherapist ? (
            <button type="button" className={s.change} aria-label="Change therapist" onClick={onChangeTherapist}>
              <Icon name="pencil-01" size={16} tone="current" className={s.pencil} />
            </button>
          ) : null}
        </div>
        <span className={s.dashes} aria-hidden="true" />
        <div className={s.parts}>
          <Part
            label="When" onEdit={() => onEdit('slot')}
            value={slot ? whenText(slot.startsAt, tz, now) : 'Not chosen yet'} sub={slot ? `${zone.short}, ${minutes} minutes` : ''}
          />
          <Part label="Session" onEdit={edit('type')} {...kindText(kind, minutes)} />
          <Part
            label={meet.label} icon={meet.icon} value={meet.value} sub={meet.sub}
            onEdit={edit(sessionPlace === 'in_person' ? 'slot' : 'mode')}
          />
          <Part label="Plan" onEdit={edit('plan')} {...planPart} />
        </div>
      </section>

      {pkgMode ? (
        <section className={s.bill} aria-label="The bill" data-bill="">
          <div className={s.lines}>
            <Line label="From your pack" value={inr(0)} />
            <Line label="Left after this" value={`${pack?.left || 0} session${pack?.left === 1 ? '' : 's'}`} />
            <span className={s.billDashes} aria-hidden="true" />
            <div className={s.total}><span>To pay</span><strong>{inr(0)}</strong></div>
          </div>
        </section>
      ) : (
        <section className={s.bill} aria-label="The bill" data-bill="">
          <div className={s.lines}>
            <Line label={bought} value={inr(bill.planTotal)} />
            {bill.packDiscount > 0 ? <Line label="Plan saving" value={`− ${inr(bill.packDiscount)}`} saving /> : null}
            {coupon ? (
              <div className={`${s.line} ${s.saving}`} data-coupon="applied">
                <span className={s.code}>
                  <span>{coupon.code}</span>
                  <button type="button" className={s.remove} onClick={onRemoveCoupon} aria-label={`Remove ${coupon.code}`}>Remove</button>
                </span>
                <span className={s.amount}>{bill.couponDiscount > 0 ? `− ${inr(bill.couponDiscount)}` : 'Checking…'}</span>
              </div>
            ) : null}
            {bill.taxMode !== 'off' ? <Line label="Govt. Taxes" value={inr(bill.taxAmount)} /> : null}
            <span className={s.billDashes} aria-hidden="true" />
            <div className={s.total}><span>To pay</span><strong>{inr(bill.total)}</strong></div>
          </div>
          {bill.saved > 0 ? (
            <p className={s.band}>
              {`You’re saving ${inr(bill.saved)} ${bill.couponDiscount > 0 ? 'in all' : 'with this plan'}`}
            </p>
          ) : null}
        </section>
      )}

      {!pkgMode && !coupon ? (
        <button type="button" className={s.couponRow} onClick={onCoupon} data-coupon="">
          <Icon name="tag-01" size={20} tone="current" />
          <span className={s.couponText}>Add a coupon</span>
          <Icon name="chevron-right" size={16} tone="current" />
        </button>
      ) : null}
      {/* H89: a kept code that no longer holds for the plan now chosen, in koott-b's words. */}
      {!pkgMode && couponNote ? <p className={s.couponNote} role="status" data-coupon-note="">{couponNote}</p> : null}
    </>
  );
}

export default ReviewStep;
