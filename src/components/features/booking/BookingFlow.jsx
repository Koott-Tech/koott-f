'use client';

/**
 * Booking (/book/<slug>) on the 1 Jan 2027 design (Figma 10901:6990 on; story 3.3 before it),
 * on shared parts and CSS Modules. The steps:
 *
 *   0 type       What kind of session (individual / couple; skipped for a psychiatrist)
 *   1 slot       Pick a time: composites/TimePicker, online or in person
 *   2 plan       Choose a plan, or use a pack already paid for
 *   phone        PhoneOtpFlow over the plan step, only for someone not signed in: the number
 *                and code, then a name and an email for a new one. Closing it keeps everything
 *   4 review     Review and pay; each row opens its step in a sheet
 *
 * A package already held (?package=) runs slot → review → Confirm booking. The state
 * and behaviour are in useBookingFlow and usePayment; this file draws them. The root
 * carries data-k-skin="dec12", and every sheet portals inside it.
 */

import { useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import AuthModal from '@/components/features/login/AuthModal';
import PhoneOtpFlow from '@/components/features/login/PhoneOtpFlow';
import { PromiseCards } from '@/components/composites/PromiseCards';
import { StepHeader } from '@/components/composites/StepHeader';
import { TimePicker, TimePickerSkeleton } from '@/components/composites/TimePicker';
import { Button } from '@/components/primitives/Button';
import { ToastRegion } from '@/components/primitives/Toast';
import { contactValid } from '@/components/features/login/AboutYouForm';
import { analyticsContext, track } from '@/analytics';
import { bookingBill } from '@/lib/bookingPrice';
import { whatsappUrl } from '@/lib/contact';
import { chatToBookText } from '@/lib/orderRefusal';
import { zoneById } from '@/lib/bookingZones';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { inr } from '@/lib/format';
import { dateLabel, timeLabel } from '@/lib/sessionSlots';
import { packValidity } from '@/components/composites/PackCard';
import { isPsychiatryKind, readType } from './constants';
import { useBookingFlow } from './useBookingFlow';
import { KindSkeleton, PlanSkeleton } from './BookingSkeletons';
import { BookingSummary } from './BookingSummary';
import { TypeStep } from './steps/TypeStep';
import { PlanChips, PlanStep, eachText } from './steps/PlanStep';
import { ModeStep } from './steps/ModeStep';
import { ChangeTherapist } from './change/ChangeTherapist';
import { ReviewStep } from './steps/ReviewStep';
import { ReviewHeader } from './steps/ReviewHeader';
import { PayBar } from './steps/PayBar';
import { ConfirmingState } from './states/ConfirmingState';
import { BookedState } from './states/BookedState';
import { FailedState } from './states/FailedState';
import { useFailedWayBack } from './states/useFailedWayBack';
import { NotBookable } from './states/NotBookable';
import { PackageBooked } from './states/PackageBooked';
import { PayingVeil } from './states/PayingVeil';
import { EditSheet } from './sheets/EditSheet';
import { CouponSheet } from './sheets/CouponSheet';
import { ContactSheet } from './sheets/ContactSheet';
import { HoldSheet } from './sheets/HoldSheet';
import { FirstThreeSheet } from './sheets/FirstThreeSheet';
import { MeetOnSheet } from './sheets/MeetOnSheet';
import { ZoneSheet } from './sheets/ZoneSheet';
import { LeaveDialog } from './sheets/LeaveDialog';
import { bookedSessionPath } from './states/useBookedMoveOn';
import { clinicName, dayText, planText, whenText } from './sessionWords';
import { Sky } from './look/Sky';
import look from './look/Look.module.css';
import b from './Booking.module.css';
import s from './steps/FirstSteps.module.css';
import { therapistPhoto } from '@/lib/therapistPhoto';

const shortWhen = (instant, tz) => `${dateLabel(instant, tz, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeLabel(instant, tz)}`;

const RING = { 0: 1, 1: 2, 2: 3 };

/** `ownTherapist`, `ownPackage`: a client's own, hidden therapist (story 2.4, app/own-therapist). */
export default function BookingFlow({ slug, ownTherapist = null, ownPackage = null }) {
  const rootRef = useRef(null);
  const failedHeading = useRef(null);
  const reviewHeading = useRef(null);
  const f = useBookingFlow(slug, { own: ownTherapist, ownPackage });
  const { therapist, tz, slot, plan, kind, pkgMode, step } = f;
  const zone = zoneById(f.zoneId);
  // Story 4.3: Esc closes the Failed state onto Review; focus follows (3.11).
  useFailedWayBack({ failed: Boolean(f.payFailed), onClose: f.closeFailed, failedHeadingRef: failedHeading, reviewHeadingRef: reviewHeading });
  // D4.1 (B1): Continue / Pay just above the on-screen keyboard (iOS), and the
  // focused field scrolled clear of the keyboard and the bar.
  useKeyboardInset({ revealFocused: true });
  // The recommended plan whose "Your first 3 sessions" is open; kept while the sheet closes.
  const [why, setWhy] = useState({ open: false, plan: null });
  // Which way the steps slide: from the right going on, from the left going back.
  const [shownStep, setShownStep] = useState({ step, dir: 'forward' });
  if (shownStep.step !== step) setShownStep({ step, dir: step > shownStep.step ? 'forward' : 'back' });

  const root = (children, review = false) => (
    <div
      ref={rootRef}
      className={`${b.page}${review ? ` ${look.reviewPage}` : ''}`}
      data-k-skin="dec12"
      data-booking-flow=""
    >
      <UNSAFE_PortalProvider getContainer={() => rootRef.current}>{review ? <Sky scene="review" /> : null}{children}</UNSAFE_PortalProvider>
    </div>
  );

  if (f.loadErr) return root(<div className={b.column}><p className={`${b.note} ${b.loading}`}>{f.loadErr}</p></div>);
  if (!therapist) {
    return root(
      <div className={b.column}>
        <StepHeader onBack={f.back} />
        <div className={b.content}>
          {step === 1 || f.packageParam ? <TimePickerSkeleton title="Pick a time" /> : step === 2 ? <PlanSkeleton title /> : <KindSkeleton />}
        </div>
      </div>,
    );
  }

  const name = f.name;
  const photo = therapistPhoto(therapist);
  const firstName = therapist.first_name || name.split(' ')[0] || '';
  const role = therapist.designation || therapist.title || '';
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const planSessions = readType(plan || {}).sessions || 1;
  const sessions = pkgMode ? 1 : planSessions;
  const bill = bookingBill({ price: plan?.price, unit: f.unit, sessions, coupon: f.coupon, tax: f.tax, package: Boolean(pkgMode) });
  const clinicAddress = therapist.office_address || '';
  const onReview = !f.closed && !f.payFailed && step === 4 && !f.paidDone && !f.booked && !f.authLoading;
  const review = onReview && !f.changing;
  /* The booked session's ticket (states/Ticket), for a paid booking and one from a package. */
  const openBooked = (id) => f.router.replace(bookedSessionPath(id));
  const closeBooked = () => f.router.replace('/');
  const ticket = {
    name, photo, role, tz, zoneShort: zone.short, minutes: f.minutes, kind, address: clinicAddress, mapUrl: therapist.office_maps_url,
    place: f.sessionPlace, mode: f.sessionMode,
  };

  const timePicker = (inSheet) => (
    <TimePicker
      title={inSheet ? '' : 'Pick a time'} firstName={firstName} zone={zone} onZone={inSheet ? undefined : () => f.setZoneOpen(true)}
      place={f.sessionPlace} onPlace={f.canMeetInPerson && !pkgMode ? f.choosePlace : undefined}
      placeName={therapist.city ? `Koott, ${therapist.city}` : clinicName(clinicAddress)}
      todayKey={f.todayKey} days={f.stripDays} freeOn={f.freeOn} day={f.day} onDay={f.showDay}
      emptyWord={f.sessionPlace === 'in_person' ? 'None' : 'Full'}
      busy={f.timesBusy} dayBusy={f.dayBusy} error={f.soonErr || f.daysErr} onRetry={f.retrySoon} fullyBooked={f.fullyBooked}
      month={f.month} onMonth={(d) => f.setMonth(new Date(f.month.getFullYear(), f.month.getMonth() + d, 1))}
      monthFree={f.openDays} monthBusy={f.daysBusy} monthError={f.daysErr} monthIn={inSheet ? 'inline' : 'sheet'}
      slot={slot} onPick={f.chooseSlot} taken={f.takenSlot}
    />
  );
  const planStep = (
    <PlanStep
      singles={f.singles} bundles={f.bundles} plan={plan} singleOf={f.singleOf} onPick={f.pickPlan} onWhy={(p) => setWhy({ open: true, plan: p })}
      offers={f.editing ? null : f.planOffers} onPickOwned={f.pickOwnedPlan}
    />
  );
  const modeStep = (
    <ModeStep
      place={f.sessionPlace} mode={f.sessionMode} onPlace={f.choosePlace} onMode={f.chooseCallMode}
      onInPerson={f.confirmInPerson} address={clinicAddress} mapUrl={therapist.office_maps_url}
    />
  );
  const typeStep = <TypeStep choices={f.typeChoices} kind={isPsychiatryKind(kind) ? f.typeChoices[0].id : kind} onChoose={f.chooseKind} />;

  /* A step's body is keyed by its step and slides in with .km-step (280 ms; a plain fade
     under reduced motion); the header stays, only its ring moves. The sticky bar under
     Continue and Pay is one element after the body: it slides up once (.km-sheet), and
     only its label crosses over (D7a, MO2 gap 10). */
  const swap = `${b.content} km-step`;
  let body;
  let bar = null;
  if (f.closed) {
    body = <NotBookable name={name} text={f.closed.text} paid={f.closed.paid} />;
  } else if (f.packageParam && !pkgMode && !f.pkgErr) {
    body = <div className={b.content}><TimePickerSkeleton title="Pick a time" /></div>;
  } else if (f.packageParam && !pkgMode) {
    body = (
      <div className={b.content}>
        <p className={b.error}>{f.pkgErr}</p>
        {!f.isAuthenticated() ? <Button onPress={() => f.setAuthOpen(true)}>Log in</Button>
          : f.pkgUnread ? <Button onPress={f.readPackageAgain}>Try again</Button>
            : <Button href="/profile/packages">My Packages</Button>}
      </div>
    );
  } else if (f.booked) {
    body = (
      <PackageBooked
        booked={f.booked}
        ticket={{
          ...ticket, place: null, mode: null, startsAt: f.booked.startsAt, sessionId: f.booked.sessionId,
          number: f.booked.number, total: f.booked.total, single: 'From your pack', paid: 'From your pack',
        }}
        onSession={() => openBooked(f.booked.sessionId)}
        onClose={closeBooked}
        onAnother={f.bookAnother}
      />
    );
  } else if (f.payFailed) {
    body = (
      <FailedState
        card={slot ? {
          photo, initials, when: whenText(slot.startsAt, tz), price: plan ? bill.total : null,
          line: plan ? `${name} · ${planText(planSessions, f.isPsychiatrist)}` : name,
        } : null}
        heldLeft={f.heldLeft}
        paying={f.paying}
        onRetry={f.retryPayment}
        headingRef={failedHeading}
      />
    );
  } else if (step === 0) {
    body = (
      <div key="type" className={swap}>
        <h1 className={b.stepTitle}>What kind of session?</h1>
        {typeStep}
      </div>
    );
  } else if (step === 1) {
    // Back to a time already picked: it can simply be kept (10901:7505).
    const cameBack = Boolean(slot) && !f.moving && !f.fullyBooked && !f.editing;
    body = (
      <div key="slot" className={`${swap} ${b.isTimes}`}>
        {timePicker(false)}
        {!cameBack && !f.fullyBooked && <PromiseCards className={b.promises} />}
      </div>
    );
    if (f.fullyBooked) {
      bar = (
        <div className={b.barStack}>
          <Button size="lg" kind="book" fullWidth className={look.main} href={whatsappUrl(`Hi Koott, please tell me when ${name} is free.`)} target="_blank" rel="noopener noreferrer">
            Tell me when {firstName} is free
          </Button>
          <Button size="lg" kind="ghost" fullWidth className={look.text} href="/book-malayali-psychologists">See similar therapists</Button>
        </div>
      );
    } else if (cameBack) {
      bar = (
        <div className={b.barRow}>
          <span className={b.barWhen}>
            <strong>{`${dayText(slot.startsAt, tz)}, ${timeLabel(slot.startsAt, tz)}`}</strong>
            <span>{f.minutes} min, {f.sessionPlace === 'in_person' ? 'in person' : 'online'}</span>
          </span>
          <Button size="lg" kind="book" className={`${b.barButton} ${look.main}`} isDisabled={f.slotUnchecked} onPress={f.continueWithSlot}>Continue</Button>
        </div>
      );
    }
  } else if (step === 2) {
    const usesPack = f.planOffers.length > 0;
    body = (
      <div key="plan" className={swap}>
        <div className={b.planTop}>
          <h1 className={b.stepTitle}>{usesPack ? 'Use your pack' : 'Choose a plan'}</h1>
          <PlanChips slot={slot} tz={tz} place={f.sessionPlace} kind={kind} onTime={f.back} />
        </div>
        {f.nonClientSignedIn && (
          <p className={b.error}>
            You&apos;re signed in with a Koott staff account. Sessions are booked from a client account.{' '}
            <Button kind="ghost" size="sm" onPress={() => f.logout()}>Log out</Button> to book as a client.
          </p>
        )}
        {!f.packagesRead || f.resuming ? <PlanSkeleton /> : planStep}
        <PromiseCards className={b.promises} />
      </div>
    );
  } else if (onReview && f.changing) {
    body = (
      <div key="change" className={swap}>
        <ChangeTherapist
          therapist={therapist} slot={slot} slotKind={f.slotKind} kind={kind} tz={tz} place={f.sessionPlace}
          onPick={f.changeTherapist} onBack={f.closeChange}
        />
      </div>
    );
  } else if (review) {
    const payReady = slot && !f.slotUnchecked && plan && kind && f.sessionPlace && (f.sessionPlace === 'in_person' || f.sessionMode) && contactValid(f.about) && !f.nonClientSignedIn;
    body = (
      <div key="review" className={`${swap} ${look.reviewBody}`}>
        <ReviewStep
          name={name} photo={photo} role={role} initials={initials}
          kind={kind} minutes={f.minutes} plan={plan} pkgMode={pkgMode} slot={slot} tz={tz} zone={zone}
          pack={pkgMode ? { number: f.pkgSessionNo, total: f.pkgTotal, left: f.pkgLeft } : null}
          sessionPlace={f.sessionPlace} sessionMode={f.sessionMode} clinicAddress={clinicAddress}
          bill={bill} coupon={f.heldCoupon} couponNote={f.couponNote}
          onCoupon={() => { f.setCouponNote(''); f.setCouponOpen(true); }} onRemoveCoupon={f.removeCoupon}
          onEdit={f.openEdit} onChangeTherapist={f.canChangeTherapist ? f.openChange : undefined}
        />
        {f.payErr && <p className={b.error}>{f.payErr}</p>}
        {f.slotUnchecked && f.daysErr && (
          <p className={b.error}>
            We could not load the free times.{' '}
            <Button kind="ghost" size="sm" onPress={f.readTimesAgain}>Try again</Button>
          </p>
        )}
      </div>
    );
    if (pkgMode) {
      bar = (
        <PayBar startsAt={slot?.startsAt} tz={tz} terms="Confirm booking">
          <Button kind="book" size="lg" fullWidth className={look.main} isDisabled={!slot || f.slotUnchecked} loading={f.confirming} onPress={f.confirmPackageSession}>
            <span key="confirm" className="km-swap">Confirm booking</span>
          </Button>
        </PayBar>
      );
    } else if (f.payBlocked) {
      /* create-order said PRICE_NOT_SET (story 12.1): no Pay to retry; the way on is chat. */
      bar = (
        <PayBar startsAt={slot?.startsAt} tz={tz}>
          <Button
            kind="book" size="lg" fullWidth className={look.main} iconStart="message-circle-01"
            href={whatsappUrl(chatToBookText(name))} target="_blank" rel="noopener noreferrer"
          >
            <span key="chat" className="km-swap">Chat with us</span>
          </Button>
        </PayBar>
      );
    } else {
      bar = (
        <PayBar startsAt={slot?.startsAt} tz={tz} terms="Agree & pay">
          <Button kind="book" size="lg" fullWidth className={look.main} isDisabled={!payReady || f.couponChecking} loading={f.paying} onPress={f.pay}>
            <span key="pay" className="km-swap">{`Agree & pay ${inr(bill.total)}`}</span>
            <span className={`${b.sheen} km-loop-sheen`} aria-hidden="true" />
          </Button>
        </PayBar>
      );
    }
  }

  const showHeader = !f.paidDone && !f.booked;
  const showAside = !f.closed && !f.payFailed && step < 4 && !f.paidDone && !f.booked;
  const editTitle = { type: 'Session type', slot: 'Date and time', plan: 'Session plan', mode: 'How would you like to talk?' }[f.editShown] || '';

  const ring = f.closed || f.payFailed || pkgMode || f.packageParam ? null : RING[step];

  return root(
    <>
      <div className={`${b.layout}${showAside ? '' : ` ${b.isSingle}`}`} data-step-dir={shownStep.dir}>
        <div className={review ? `${b.column} ${look.over}` : b.column}>
          {showHeader && (
            review
              ? <ReviewHeader onBack={f.back} title={pkgMode ? 'Review and book' : 'Review and pay'} headingRef={reviewHeading} heldLeft={f.heldLeft} />
              : <StepHeader onBack={f.back} name={f.payFailed || f.changing ? '' : name} photo={photo} step={ring} steps={ring ? 3 : undefined} />
          )}
          {body}
          {bar && (
            <div className={`${b.bar} ${review ? look.payBar : b.isStep} km-sheet`} data-k-kb-bar="end">
              {bar}
            </div>
          )}
        </div>
        {showAside && (
          <BookingSummary
            name={name} photo={photo} role={role} kind={kind} minutes={f.minutes} slot={slot} tz={tz}
            sessionMode={f.sessionMode} sessionPlace={f.sessionPlace} plan={plan} paid={Boolean(pkgMode)}
          />
        )}
      </div>

      {f.paidDone && (
        <BookedState
          booked={f.paidDone}
          ticket={{
            ...ticket, startsAt: f.paidDone.startsAt, sessionId: f.paidDone.sessionId,
            number: 1, total: planSessions, single: planText(1, f.isPsychiatrist), paid: inr(f.paidDone.paid),
          }}
          onSession={() => openBooked(f.paidDone.sessionId)}
          onClose={closeBooked}
        />
      )}
      {f.payStage === 'confirming' && (
        <ConfirmingState
          name={name} firstName={firstName} photo={photo}
          whenText={slot ? `${dateLabel(slot.startsAt, tz, { weekday: 'long' })}, ${timeLabel(slot.startsAt, tz)}` : ''}
        />
      )}
      {f.payStage && f.payStage !== 'confirming' && <PayingVeil stage={f.payStage} />}

      <ToastRegion className={b.toasts} />
      <FirstThreeSheet
        open={why.open} onClose={() => setWhy((w) => ({ ...w, open: false }))} firstName={firstName}
        line={why.plan ? `${eachText(why.plan)}.${Number(why.plan.validity_days) > 0 ? ` Use them within ${packValidity(why.plan).toLowerCase()}.` : ''}` : ''}
        onChoose={() => { setWhy((w) => ({ ...w, open: false })); f.pickPlan(why.plan); }}
      />
      <ZoneSheet open={f.zoneOpen} onClose={() => f.setZoneOpen(false)} zoneId={f.zoneId} onPick={f.chooseZone} />
      <CouponSheet
        open={f.couponOpen} onClose={() => { f.setCouponOpen(false); f.setCouponErr(''); }}
        text={f.couponText} onText={(t) => { f.setCouponText(t); f.setCouponErr(''); }}
        checking={f.couponState === 'checking'} error={f.couponErr}
        price={Number(plan?.price || 0)}
        onApply={(code) => f.applyCoupon(Number(plan?.price || 0), code)}
      />
      <MeetOnSheet open={f.editing === 'mode'} onClose={() => f.setEditing(null)} mode={f.sessionMode} onPick={f.chooseCallMode} />
      <ContactSheet
        open={review && !pkgMode && !f.nonClientSignedIn && !f.phoneOpen && !contactValid(f.about)}
        about={f.about} onClose={f.back} onDone={(v) => f.setAbout((a) => ({ ...a, ...v }))}
      />
      <HoldSheet
        open={review && contactValid(f.about) && f.hold.over && !f.editing && !f.couponOpen} timeText={slot ? timeLabel(slot.startsAt, tz) : ''} minutes={f.hold.minutes}
        keeping={f.hold.keeping} onKeep={f.hold.keep} onClose={f.hold.dismiss}
        onOther={() => { f.hold.dismiss(); f.openEdit('slot'); }}
      />
      <LeaveDialog
        open={Boolean(f.leaveAsk)} onStay={f.stayHere} review={step === 4} name={name}
        slotText={slot ? shortWhen(slot.startsAt, tz) : ''} onLeave={f.leaveTo} onPay={f.pay}
      />

      <EditSheet open={Boolean(f.editing) && f.editing !== 'mode'} title={editTitle} onClose={() => f.setEditing(null)}>
        {f.editShown === 'type' && typeStep}
        {f.editShown === 'slot' && timePicker(true)}
        {f.editShown === 'plan' && (
          <>
            {f.typeChoices.length > 1 && <Button kind="quiet" size="sm" onPress={() => f.setEditing('type')}>Change session type</Button>}
            {!plan && <p className={b.note}>Plans are priced per session type, so choose one for this session.</p>}
            {planStep}
          </>
        )}
      </EditSheet>

      {/* The number check, as a bottom sheet over the plan step once a plan is picked.
          Closing it stays there, with everything kept. */}
      <PhoneOtpFlow
        open={f.phoneOpen && !f.closed && !f.paidDone && !f.booked && !f.packageParam}
        look="booking"
        onClose={f.closePhone}
        verifyExtras={{ psychologistId: therapist?.id, analytics: analyticsContext() }}
        createExtras={{ psychologistId: therapist?.id }}
        onCodeVerified={() => track('phone_verified', {}, { psychologistId: therapist?.id })}
        onCodeFailed={() => track('booking_step_error', { step: 'phone', code: 'otp_failed' })}
        onDone={f.phoneDone}
      />

      <AuthModal
        open={f.authOpen}
        onClose={() => f.setAuthOpen(false)}
        preventReload
        onAuthSuccess={() => {
          f.setAuthOpen(false);
          if (f.authFor === 'pay') f.setPendingPay(true);
        }}
      />
    </>,
    review,
  );
}
