'use client';

import { AGREEMENT_PATH, REFUND_PATH } from '@/lib/wixPaths';
import { Bill, PriceRow } from '@/components/composites/Bill';
import { Icon } from '@/components/primitives/Icon';
import { inr } from '@/lib/format';
import { isPlanPurchase } from '@/lib/planPurchases';
import { CANCEL_REFUND_LINE, PACK_CANCEL_LINE, PLAN_CANCEL_LINE, RESCHEDULE_LINE, packValidityLine } from '@/lib/policy';
import { SESSION_MINUTES, timeLabel } from '@/lib/sessionSlots';
import { MODE_LABEL, PLACE_LABEL, TYPE_TITLE } from '../constants';
import { MODE_ICON } from './ModeStep';
import s from './Review.module.css';

const SALE = '/design/booking3/sale-02.svg';
const PIN = <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 18s6-5.2 6-10A6 6 0 1 0 4 8c0 4.8 6 10 6 10Z" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="10" cy="8" r="2" fill="currentColor" /></svg>;

/** "16 Nov, 2026" in the zone (Figma 7858:85934). */
export function reviewDate(instant, tz) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' })
    .formatToParts(new Date(instant)).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month}, ${parts.year}`;
}

/** "7:00 PM - 7:50 PM": the start and the end in the zone. */
export function reviewTimes(instant, minutes, tz) {
  const end = new Date(new Date(instant).getTime() + (minutes || 50) * 60000);
  return `${timeLabel(instant, tz)} - ${timeLabel(end, tz)}`;
}

const Chevron = () => <span className={s.chev}><Icon name="chevron-right" size={16} tone="current" /></span>;

/**
 * Review and pay (Figma 7858:85934; B2, B3, B7): the therapist ›, one type + plan +
 * price row, Mode with its icon and length, a split Date | Time row with the zone
 * chip and the end time; each row opens its edit sheet. Then the coupon card, the
 * Bill (Plan Total, pack discount, coupon, "Govt. Taxes" when GST is on, Total,
 * "You saved"), and Good to know with the hours from lib/policy. `coupon` is the code
 * kept (the card); the bill's coupon line follows `bill` only (H89: while a kept code
 * is re-checked for a new plan, the bill carries no coupon).
 */
/** What cancelling means for this booking: a single session, one of a pack, or one of a plan already bought. */
function cancelLine(pkgMode, sessions) {
  if (isPlanPurchase(pkgMode)) return PLAN_CANCEL_LINE;
  return pkgMode || sessions > 1 ? PACK_CANCEL_LINE : CANCEL_REFUND_LINE;
}

export function ReviewStep({
  name, photo, role, initials, onTherapist,
  kind, minutes = SESSION_MINUTES[kind] || 50, plan, planName, pkgMode, slot, tz, zone, sessionPlace, sessionMode, clinicAddress,
  bill, coupon, couponNote = '', onCoupon, onRemoveCoupon, onEdit,
}) {
  const sessions = bill.sessions;
  const validity = Number(plan?.validity_days) || 0;
  return (
    <>
      <div className={s.card} data-review-card="">
        <button type="button" className={s.row} onClick={onTherapist}>
          {photo
            ? <img className={s.photo} src={photo} alt="" width={48} height={48} style={{ width: 48, height: 48 }} />
            : <span className={`${s.photo} ${s.initials}`} aria-hidden="true">{initials}</span>}
          <span className={s.grow}>
            <span className={s.name}>{name}</span>
            {role && <span className={s.role}>{role}</span>}
          </span>
          <Chevron />
        </button>

        <button type="button" className={s.row} disabled={Boolean(pkgMode)} onClick={() => onEdit('plan')}>
          <span className={s.grow}>
            <span className={s.strong}>{TYPE_TITLE[kind] || 'Not chosen yet'}</span>
            <span className={s.sub}>{planName}</span>
          </span>
          {!pkgMode && plan && <span className={s.price}>{inr(bill.planTotal)}</span>}
          {!pkgMode && <Chevron />}
        </button>

        {!pkgMode && (
          <button type="button" className={s.row} onClick={() => onEdit('mode')}>
            <span className={s.grow}>
              <span className={s.label}>Mode</span>
              <span className={`${s.iconLine} ${s.strong}`}>
                <span className={s.icon}>{sessionPlace === 'in_person' ? PIN : MODE_ICON[sessionMode]}</span>
                {sessionPlace === 'in_person'
                  ? `${PLACE_LABEL.in_person} · ${minutes} min`
                  : sessionMode ? `${MODE_LABEL[sessionMode]} · ${minutes} min` : 'Not chosen yet'}
              </span>
              {sessionPlace === 'in_person' && clinicAddress && <span className={s.sub}>{clinicAddress}</span>}
            </span>
            <Chevron />
          </button>
        )}

        <button type="button" className={s.row} onClick={() => onEdit('slot')}>
          <span className={s.split}>
            <span className={s.half}>
              <span className={s.label}>Date</span>
              <span className={s.strong}>{slot ? reviewDate(slot.startsAt, tz) : 'Not chosen yet'}</span>
            </span>
            <span className={s.half}>
              <span className={`${s.iconLine} ${s.label}`}>
                Time
                <span className={s.zoneChip}>
                  {zone.id === 'IST'
                    ? <img className={s.flag} src="/design/booking3/flag-india-round.svg" alt="" width={12} height={12} style={{ width: 12, height: 12 }} />
                    : null}
                  {zone.short}
                </span>
              </span>
              <span className={s.strong}>{slot ? reviewTimes(slot.startsAt, minutes, tz) : ''}</span>
            </span>
          </span>
          <Chevron />
        </button>
      </div>

      {!pkgMode && (coupon ? (
        <div className={s.coupon} data-coupon="applied">
          <span className={s.couponIcon}><img src={SALE} alt="" width={20} height={20} style={{ width: 20, height: 20 }} /></span>
          <span className={s.couponText}><b>{coupon.code}</b> applied</span>
          <button type="button" className={s.remove} onClick={onRemoveCoupon}>Remove</button>
        </div>
      ) : (
        <button type="button" className={s.coupon} onClick={onCoupon} data-coupon="">
          <span className={s.couponIcon}><img src={SALE} alt="" width={20} height={20} style={{ width: 20, height: 20 }} /></span>
          <span className={s.couponText}>Have a coupon?</span>
          <Chevron />
        </button>
      ))}
      {/* H89: a kept code that no longer holds for the plan now chosen, in koott-b's words. */}
      {!pkgMode && couponNote && <p className={s.couponNote} role="status" data-coupon-note="">{couponNote}</p>}

      {/* A session of a package already held has nothing to pay: no Bill (story 2.4). */}
      {!pkgMode && (
        <Bill total={inr(bill.total)} saved={bill.saved > 0 ? `You saved ${inr(bill.saved)} on this booking` : null}>
          <PriceRow
            label="Plan Total"
            detail={sessions > 1 ? `(${sessions} session x ${inr(bill.unit)})` : null}
            value={inr(bill.planTotal)}
            strong
            rule={bill.packDiscount > 0 || bill.couponDiscount > 0 || bill.taxMode !== 'off' ? 'dashed' : undefined}
          />
          {bill.packDiscount > 0 && <PriceRow label="Pack discount" value={`− ${inr(bill.packDiscount)}`} tone="discount" tag />}
          {bill.couponDiscount > 0 && <PriceRow label="Coupon" value={`− ${inr(bill.couponDiscount)}`} tone="discount" tag />}
          {bill.taxMode !== 'off' && <PriceRow label="Govt. Taxes" value={inr(bill.taxAmount)} tone="muted" tag />}
        </Bill>
      )}

      <div className={s.gtk}>
        <p className={s.gtkHead}>Good to know</p>
        <p className={s.gtkLine}>{RESCHEDULE_LINE}</p>
        <p className={s.gtkLine}>{cancelLine(pkgMode, sessions)}</p>
        {!pkgMode && sessions > 1 && validity > 0 && <p className={s.gtkLine}>{packValidityLine(validity)}</p>}
        <p className={s.terms}>
          By paying you agree to the <a href="/terms-and-conditions" target="_blank" rel="noreferrer">Terms</a>,
          {' '}<a href={AGREEMENT_PATH} target="_blank" rel="noreferrer">Consent to therapy</a> and
          {' '}<a href={REFUND_PATH} target="_blank" rel="noreferrer">Refund policy</a>.
        </p>
      </div>
    </>
  );
}

export default ReviewStep;
