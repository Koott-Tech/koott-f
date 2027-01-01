'use client';

/**
 * Booking's money path (story 3.3), moved from BookingFlow.jsx without a change to
 * what is sent or opened: create-order (one round trip that checks the price and
 * holds the slot), the Razorpay options, confirm, the /payment/success hand-off,
 * the failed-payment screen and its hold countdown, the coupon check, and booking
 * a session from a package already held. New only: the order carries 3.14's
 * bookingFor for Someone else; in-person sends no call mode (koott-b stores '').
 *
 * Story 8.2: a plan bought on Pricing books the same way as a package (nothing to pay):
 * from `?package=<its id>`, or chosen on the plan step (startPlanMode). The booking
 * names the therapist (`psychologist_id`, which binds an unbound plan) and koott-b's
 * refusal message is what the client sees (PLAN_EXPIRED, PLAN_USED_UP,
 * PLAN_NOT_FOR_THERAPIST, NOT_YOUR_PLAN).
 */

import { useCallback, useEffect, useState } from 'react';
import { analyticsContext, reportPayment, track } from '@/analytics';
import { checkoutApi, clientApi, paymentApi } from '@/lib/api/client';
import { clearClientReads } from '@/lib/api/useApi';
import { isPlanPurchase, planAsBookingPlan, planCoversTherapist, planState } from '@/lib/planPurchases';
import { clearDraft } from '@/lib/bookingDraft';
import { NO_LONGER_CODE } from '@/lib/notBookable';
import { isTakenAnswer, orderRefusal } from '@/lib/orderRefusal';
import { istBookingValues } from '@/lib/bookingZones';
import { nextOfPackage } from '@/lib/sessionLengths';
import { SESSION_LENGTH_LABEL, SESSION_MINUTES, clientTimeZone } from '@/lib/sessionSlots';
import { RAZORPAY_THEME_COLOUR } from '@/styles/paymentTheme';
import { ageFromYear } from '@/components/features/login/AboutYouForm';
import { TYPE_LABEL, bookingForBody, itemKindOf, readType } from './constants';
import { confirmPayment, loadRazorpay } from './payment';
import { useSlotHold } from './useSlotHold';

/** koott-b's refusal words, said before booking when the row already shows them (story 8.2). */
export const PLAN_TEXT = {
  expired: 'This plan has ended, so its sessions can no longer be booked.',
  used: 'All sessions in this plan are used.',
  notForTherapist: "This plan can't be used with this therapist.",
};

export function usePayment({
  therapist, name, unitPrice, slot, plan, kind, about, verified, accountPhone, sessionMode, sessionPlace, who, someone,
  packageParam, authLoading, signedIn, isAuthenticated, user, setKind, setPlan, setStep, setAuthFor, setAuthOpen,
  slotUnchecked, forgetVerified, step, closed, onRefused, linkedSlot, onSlotTaken,
}) {
  // The order says which zone the confirmation email and WhatsApp use: the browser's,
  // as before (the zone picker only changes what this page shows).
  const [browserTz] = useState(() => clientTimeZone());
  const [pendingPay, setPendingPay] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payErr, setPayErr] = useState('');
  /* create-order said PRICE_NOT_SET (story 12.1): no server price, so Pay can't work.
     Review's bar offers chat instead, until another plan is chosen. */
  const [payBlocked, setPayBlocked] = useState(false);
  const [blockedPlan, setBlockedPlan] = useState(null);
  const [payFailed, setPayFailed] = useState(null);
  const [heldUntil, setHeldUntil] = useState(null);
  const [payStage, setPayStage] = useState(null); // 'order' | 'opening' | 'confirming'
  const [pkgMode, setPkgMode] = useState(null);
  const [pkgErr, setPkgErr] = useState('');
  /* The package could not be read (not: read, and it cannot be booked from): worth another try. */
  const [pkgUnread, setPkgUnread] = useState(false);
  const [pkgTry, setPkgTry] = useState(0);
  const readPackageAgain = () => setPkgTry((n) => n + 1);
  const [confirming, setConfirming] = useState(false);
  const [booked, setBooked] = useState(null);
  const [paidDone, setPaidDone] = useState(null);
  /* The coupon. The code is all the client ever sends: the server re-checks it when
     the order is created and decides the amount. */
  const [couponText, setCouponText] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponState, setCouponState] = useState('');
  const [couponErr, setCouponErr] = useState('');
  /* H89: the line Review shows when a kept code no longer holds for the plan now
     chosen (koott-b's own reason), until another code is tried or the sheet opens. */
  const [couponNote, setCouponNote] = useState('');

  /* In development ?payfail=1 draws the failed-payment screen and ?preview=confirming /
     ?preview=booked the two screens that need a real payment. Compiled out of a
     production build. */
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || typeof window === 'undefined') return;
    const q = new URLSearchParams(window.location.search);
    if (q.get('payfail') === '1') {
      setPayFailed({ reason: 'preview' });
      setHeldUntil(new Date(Date.now() + 9 * 60000 + 42000).toISOString());
    }
    if (q.get('preview') === 'confirming') setPayStage('confirming');
    if (q.get('preview') === 'booked') {
      setPaidDone({
        startsAt: new Date(Date.now() + 864e5).toISOString(), sessionId: null,
        orderId: 'preview', amount: 3500, paid: 3500, kind: 'individual', saved: 498,
      });
    }
  }, []);

  /* Review holds the time while it is read, and the Failed state says how long the order's
     own hold still runs: one clock (useSlotHold), to the end koott-b gave. */
  const holdPlan = plan && !plan.fromPlan && plan.id ? plan.id : null;
  const heldMinutes = SESSION_MINUTES[kind];
  const hold = useSlotHold({
    wanted: step === 4 && !closed && !slotUnchecked && !paidDone && !booked && Boolean(plan && kind && therapist)
      && isAuthenticated() && (!user?.role || user.role === 'client'),
    busy: paying || confirming || Boolean(payStage) || Boolean(payFailed),
    slot,
    body: slot && therapist ? {
      psychologistId: therapist.id,
      scheduledDate: istBookingValues(slot).scheduledDate,
      scheduledTime: String(istBookingValues(slot).scheduledTime || '').slice(0, 5), // hold-slot reads HH:MM
      ...(holdPlan ? { packageId: holdPlan } : {}),
      // koott-b reads the length off the package; a couple's session, and a plan, name theirs.
      ...((!holdPlan || kind === 'couple') && heldMinutes ? { sessionMinutes: heldMinutes } : {}),
    } : null,
    heldUntil,
    setHeldUntil,
    onTaken: onSlotTaken,
  });
  const heldLeft = hold.left;

  // `picked`: an offer's own code ("Use" in the coupon sheet); without it, what was typed.
  const applyCoupon = useCallback(async (amount, picked) => {
    const code = (typeof picked === 'string' ? picked : couponText).trim().toUpperCase();
    if (!code || couponState === 'checking') return false;
    setCouponState('checking'); setCouponErr('');
    try {
      const res = await checkoutApi.checkCoupon({ code, amount });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        setCoupon(null); setCouponState('bad');
        setCouponErr(json.message || 'That code did not work.');
        return false;
      }
      // Kept with the amount it was checked against (H89: a plan change re-checks it).
      setCoupon(json.data ? { ...json.data, checkedFor: Number(amount) } : null);
      setCouponState('');
      setCouponText('');
      setCouponNote('');
      track('coupon_applied', { code });
      return true;
    } catch (_) {
      setCouponState('bad');
      setCouponErr('We could not check that code just now.');
      return false;
    }
  }, [couponText, couponState]);
  const removeCoupon = useCallback(() => {
    setCoupon(null); setCouponState(''); setCouponErr(''); setCouponText(''); setCouponNote('');
  }, []);

  /* H89: a code kept across a plan change. create-order re-validates the code against
     the plan's server price (the same price the order sends as `amount`) and charges
     what that answer leaves, plus GST. koott-b's answer for the old price is stale the
     moment the price changes, so it is never billed or sent: the code is checked again
     against the new price through the same POST /coupons/validate, and the bill uses
     the new answer. A code that no longer holds is dropped with koott-b's reason (as an
     invalid code is today); so is one that can't be checked (today's line), so nothing
     is ever charged that Review did not show. An unpriced plan (no price) is not
     checked: create-order refuses it with PRICE_NOT_SET before any coupon. */
  const price = Number(plan?.price) || 0;
  const couponFresh = Boolean(coupon) && Math.abs(Number(coupon.checkedFor) - price) <= 0.005;
  const couponChecking = Boolean(coupon) && !couponFresh && !pkgMode && price > 0;
  const recheckCode = couponChecking ? coupon.code : null;
  useEffect(() => {
    if (!recheckCode) return undefined;
    let off = false;
    const drop = (line) => { setCoupon(null); setCouponNote(line); };
    checkoutApi.checkCoupon({ code: recheckCode, amount: price })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (off) return;
        if (!res.ok || json.success === false || !json.data) { drop(json.message || 'That code did not work.'); return; }
        setCoupon({ ...json.data, checkedFor: price });
      })
      .catch(() => { if (!off) drop('We could not check that code just now.'); });
    return () => { off = true; };
  }, [recheckCode, price]);
  // What the bill and the order use: only an answer for the price shown now.
  const billCoupon = couponFresh && !pkgMode ? coupon : null;

  const pay = useCallback(async () => {
    if (slotUnchecked) return; // Review says why, and offers to read the times again
    if (!isAuthenticated()) { setAuthFor('pay'); setAuthOpen(true); return; }
    if (user?.role && user.role !== 'client') {
      setPayErr('Sessions are booked from a client account. Please log out and sign in as a client.');
      return;
    }
    setPaying(true); setPayErr(''); setPayStage('order');
    try {
      const razorpayReady = loadRazorpay();
      const { scheduledDate, scheduledTime } = istBookingValues(slot); // always IST (B5)
      const order = await paymentApi.createPaymentOrder({
        scheduledDate,
        scheduledTime,
        psychologistId: therapist.id,
        amount: plan.price,
        packageId: plan.id,
        sessionType: readType(plan).sessions > 1 ? 'Package Session' : 'Individual Session',
        clientName: about.name,
        clientEmail: about.email,
        clientPhone: verified?.phone || accountPhone,
        phoneVerificationToken: verified?.token,
        // Booking no longer asks for the year of birth; an account that has one still sends the age.
        ...(ageFromYear(about.year) ? { clientAge: ageFromYear(about.year) } : {}),
        emergencyContact: about.emergency || null,
        clientTimeZone: browserTz,
        sessionMode,
        sessionPlace,
        // Who the session is for, in 3.14's shape; left out for Myself.
        bookingFor: bookingForBody(who, someone),
        analytics: analyticsContext(),
        // Only a code checked against this plan's price (H89), as the bill shows it.
        couponCode: billCoupon?.code || undefined,
      });
      if (order && order.success === false) throw Object.assign(new Error(order.message), { code: order.code, body: order });
      const o = order?.data ?? order;
      // Each order's own hold (story 4.3): an order with none shows no strip.
      setHeldUntil(o?.slotHeldUntil || null);

      setPayStage('opening');
      await razorpayReady;
      const sessions = readType(plan || {}).sessions || 1;
      const rz = new window.Razorpay({
        key: o.keyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        order_id: o.orderId,
        amount: o.amountInPaise,
        currency: o.currency || 'INR',
        name: 'Koott',
        image: `${window.location.origin}/favicon-512.png`,
        description: `${plan.name || TYPE_LABEL[kind]} with ${name}`,
        prefill: { name: about.name, email: about.email, contact: verified?.phone || accountPhone || '' },
        remember_customer: false,
        notes: o.notes || {},
        theme: { color: RAZORPAY_THEME_COLOUR }, // Razorpay's own window, as before
        handler: async (resp) => {
          // Razorpay's window lets the client try again on the same order: an earlier failure is over.
          setPayFailed(null);
          clearDraft(); setPayStage('confirming');
          const done = await confirmPayment(resp);
          if (!done) return; // handed over to the success page
          setPaying(false); setPayStage(null);
          if (done.taken) { setPayErr(done.message); return; }
          reportPayment(resp.razorpay_order_id); // the ad platforms' count (story 6.1); nothing waits for it
          setPaidDone({
            startsAt: slot.startsAt, sessionId: done.sessionId, orderId: resp.razorpay_order_id,
            amount: plan?.price, kind,
            paid: Number(o.amountInPaise) / 100, // what was charged: the ticket's "Paid"
            // What Review's "You saved" said: the pack's saving plus the coupon (Figma 7858:85923).
            saved: (!pkgMode && sessions > 1 ? Math.max(Math.round(unitPrice * sessions - Number(plan?.price || 0)), 0) : 0)
              + (Number(billCoupon?.discountAmount) || 0),
          });
          try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (_) { /* old browsers */ }
        },
        modal: { ondismiss: () => { setPaying(false); track('payment_dismissed'); } },
      });
      rz.on('payment.failed', (resp) => {
        const reason = String(resp?.error?.reason || resp?.error?.code || 'unknown').toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 60);
        track('payment_attempt_failed', { code: /^[a-z]/.test(reason) ? reason : 'unknown' });
        setPayErr('');
        setPayFailed({ reason: resp?.error?.description || '' });
        setPaying(false);
        setPayStage(null);
        checkoutApi.reportFailure({ razorpay_order_id: resp?.error?.metadata?.order_id || o.orderId, error: resp?.error }).catch(() => {});
      });
      rz.open();
      track('payment_opened', { item_kind: itemKindOf(plan) }, { psychologistId: therapist.id, value: Number(plan.price) || 0 });
      setPayStage(null);
    } catch (e) {
      const taken = isTakenAnswer(e) || /no longer available|already booked|just booked/i.test(e?.message || '');
      track('booking_step_error', { step: 'review', code: taken || /slot/i.test(e?.message || '') ? 'slot_taken' : 'order_failed' });
      setPaying(false);
      setPayStage(null);
      // create-order's refusals, by code, with koott-b's message (story 12.1).
      const refusal = orderRefusal(e);
      if (refusal?.action === 'pickTime' && slot) { onSlotTaken(slot); return; }
      if (refusal?.action === 'notBookable') { onRefused({ text: refusal.message, paid: false }); return; }
      if (refusal?.action === 'chat') {
        setPayErr(refusal.message);
        setPayBlocked(true);
        setBlockedPlan(plan?.id ?? null);
        return;
      }
      if (refusal) { setPayErr(refusal.message); return; }
      if (taken && slot) {
        onSlotTaken(slot);
        return;
      }
      setPayErr(e?.message || 'We could not start the payment. Please try again.');
      if (/verify your mobile/i.test(e?.message || '')) forgetVerified();
    }
  }, [isAuthenticated, user, therapist, slot, slotUnchecked, plan, about, name, browserTz, verified, accountPhone, kind, // eslint-disable-line react-hooks/exhaustive-deps
    sessionMode, sessionPlace, who, someone, billCoupon?.code, billCoupon?.discountAmount, pkgMode, unitPrice]);

  // Package mode: type and plan come from the client's package; nothing to pay.
  useEffect(() => {
    if (!packageParam || closed || authLoading || !therapist) return undefined;
    if (!isAuthenticated()) {
      setPkgErr('Please log in to book a session from your package.');
      setAuthFor('package');
      setAuthOpen(true);
      return undefined;
    }
    let off = false;
    const firstStep = () => (linkedSlot?.current ? 4 : 1);
    setPkgErr('');
    setPkgUnread(false);
    clientApi.getClientPackages()
      .then((res) => {
        if (off) return;
        const row = (res?.data?.clientPackages || []).find((x) => String(x.id) === String(packageParam));
        if (!row) { setPkgErr('We could not find that package on your account.'); return; }
        if (isPlanPurchase(row)) {
          // koott-b's words for the same refusals (it checks them again on booking).
          const state = planState(row);
          if (state === 'expired') { setPkgErr(PLAN_TEXT.expired); return; }
          if (state === 'used') { setPkgErr(PLAN_TEXT.used); return; }
          if (!planCoversTherapist(row, therapist)) { setPkgErr(PLAN_TEXT.notForTherapist); return; }
          setKind('individual');
          setPlan(planAsBookingPlan(row));
          setPkgMode(row);
          setStep(firstStep());
          return;
        }
        const withTherapist = row.psychologist?.id || row.psychologist_id;
        if (withTherapist && String(withTherapist) !== String(therapist.id)) { setPkgErr('This package is with another therapist.'); return; }
        if (!(Number(row.remaining_sessions_for_booking) > 0)) { setPkgErr('All sessions in this package are already booked.'); return; }
        const next = nextOfPackage(row); // an older package's type does not say that it is a couple's
        const k = next.type === 'couple' ? 'couple' : readType(row.package || {}).kind;
        if (k && SESSION_LENGTH_LABEL[k]) setKind(k);
        setPlan(row.session_minutes ? { ...row.package, session_minutes: next.minutes } : row.package);
        setPkgMode(row);
        setStep(firstStep());
      })
      .catch(() => { if (!off) { setPkgErr('We could not load your package just now. Please try again.'); setPkgUnread(true); } });
    return () => { off = true; };
  }, [packageParam, authLoading, signedIn, therapist, pkgTry]); // eslint-disable-line react-hooks/exhaustive-deps

  const pkgTotal = pkgMode ? (Number(pkgMode.total_sessions) || readType(pkgMode.package || {}).sessions || 1) : 0;
  const pkgLeft = pkgMode ? Number(pkgMode.remaining_sessions_for_booking) || 0 : 0;
  // koott-b's own number: after a cancelled session it is not "how many so far, and one more". It is
  // null for a plan and beside older sessions; an older koott-b does not send it.
  const pkgSessionNo = pkgMode ? Number(pkgMode.next_session_number) || Math.min(pkgTotal - pkgLeft + 1, pkgTotal) : 0;

  const confirmPackageSession = async () => {
    if (!pkgMode || !slot || slotUnchecked) return;
    setConfirming(true); setPayErr('');
    try {
      const { scheduledDate, scheduledTime } = istBookingValues(slot);
      const res = await clientApi.bookRemainingSession({
        package_id: pkgMode.id,
        // A plan names its therapist (the first booking binds it); a package has its own.
        ...(isPlanPurchase(pkgMode) ? { psychologist_id: therapist.id } : {}),
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
      });
      if (res && res.success === false) throw Object.assign(new Error(res.message || res.error), { code: res.code, body: res });
      setBooked({
        startsAt: slot.startsAt, left: Math.max(pkgLeft - 1, 0), sessionId: res?.data?.session?.id || null,
        number: pkgSessionNo, total: pkgTotal,
      });
      if (isPlanPurchase(pkgMode)) clearClientReads().catch(() => {});
    } catch (e) {
      if (e?.code === NO_LONGER_CODE && e.message) { onRefused({ text: e.message, paid: true }); return; }
      const msg = e?.message || 'We could not book this session. Please try again.';
      // About the package, not the time: another time would be refused too.
      const aboutPackage = ['PACKAGE_REFUNDED', 'NO_PLACE', 'PACKAGE_NEEDS_TEAM'].includes(e?.code);
      if (!aboutPackage && (isTakenAnswer(e) || /just booked|not available|no longer available/i.test(msg))) onSlotTaken(slot);
      else setPayErr(msg);
    } finally {
      setConfirming(false);
    }
  };

  /* Story 8.2: a plan already bought, chosen on the plan step. One individual session,
     nothing to pay: on to the time (or to Review when one is chosen). */
  const startPlanMode = (row, hasSlot) => {
    setPayErr('');
    setKind('individual');
    setPlan(planAsBookingPlan(row));
    setPkgMode({ ...row, chosenOnStep: true });
    setStep(hasSlot ? 4 : 1);
  };
  /* Back from a plan chosen on the plan step: the plans again, nothing kept. */
  const leavePlanMode = () => {
    setPayErr('');
    setPkgMode(null);
    setPlan(null);
    setStep(2);
  };

  // Another plan may be priced: a new choice lifts the PRICE_NOT_SET block.
  const planId = plan?.id ?? null;
  if (payBlocked && blockedPlan !== planId) {
    setPayBlocked(false);
    setBlockedPlan(null);
    setPayErr('');
  }

  // Razorpay's script loads while the client reads Review.
  useEffect(() => { if (step === 4) loadRazorpay().catch(() => {}); }, [step]);

  // Logging in from the modal continues straight to payment.
  useEffect(() => {
    if (pendingPay && user) { setPendingPay(false); pay(); }
  }, [pendingPay, user, pay]);

  /* The Failed state's ways on (story 4.3). Try again: closes it and pays again
     through the same pay() path (a new order; koott-b replaces this client's earlier
     hold on the slot). closeFailed (the header's Back, Esc): closes it onto Review;
     nothing is sent, and paying from Review makes a new order with what it shows. */
  const retryPayment = () => { setPayFailed(null); pay(); };
  const closeFailed = useCallback(() => { setPayFailed(null); }, []);

  return {
    pay, paying, payErr, clearPayErr: () => setPayErr(''), payBlocked, payFailed, heldLeft, payStage, retryPayment, closeFailed,
    pkgMode, pkgErr, pkgUnread, readPackageAgain, pkgTotal, pkgSessionNo, pkgLeft: Math.max(pkgLeft - 1, 0), confirming, booked, confirmPackageSession, startPlanMode, leavePlanMode,
    paidDone, setPendingPay,
    // Review's hold ran out: { over, minutes, keeping, keep, dismiss } (sheets/HoldSheet).
    hold,
    // coupon: koott-b's answer for the plan shown now (the bill's); heldCoupon: the code
    // kept, also while it is re-checked (the "applied" card); couponChecking: Pay waits.
    coupon: billCoupon, heldCoupon: pkgMode ? null : coupon, couponChecking, couponNote, setCouponNote,
    couponText, setCouponText, couponState, couponErr, setCouponErr, applyCoupon, removeCoupon,
  };
}

export default usePayment;
