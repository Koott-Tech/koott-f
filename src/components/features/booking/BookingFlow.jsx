'use client';

/**
 * Booking (/book/<slug>) on the 31 Dec design (Figma 10901:6990 on; story 3.3 before it),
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
import { analyticsContext, track } from '@/analytics';
import { bookingBill } from '@/lib/bookingPrice';
import { whatsappUrl } from '@/lib/contact';
import { chatToBookText } from '@/lib/orderRefusal';
import { zoneById } from '@/lib/bookingZones';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { inr } from '@/lib/format';
import { dateLabel, timeLabel, zoneLabel } from '@/lib/sessionSlots';
import { isPsychiatryKind, readType } from './constants';
import { useBookingFlow } from './useBookingFlow';
import { KindSkeleton, PlanSkeleton } from './BookingSkeletons';
import { BookingSummary } from './BookingSummary';
import { TypeStep } from './steps/TypeStep';
import { PlanChips, PlanStep } from './steps/PlanStep';
import { ModeStep } from './steps/ModeStep';
import { ReviewStep } from './steps/ReviewStep';
import { ConfirmingState } from './states/ConfirmingState';
import { BookedState } from './states/BookedState';
import { BookedExit } from './states/BookedExit';
import { FailedState } from './states/FailedState';
import { useFailedWayBack } from './states/useFailedWayBack';
import { NotBookable } from './states/NotBookable';
import { PackageBooked } from './states/PackageBooked';
import { PayingVeil } from './states/PayingVeil';
import { EditSheet } from './sheets/EditSheet';
import { CouponSheet } from './sheets/CouponSheet';
import { HowManySheet } from './sheets/HowManySheet';
import { ZoneSheet } from './sheets/ZoneSheet';
import { LeaveDialog } from './sheets/LeaveDialog';
import { WelcomeDialog } from './sheets/WelcomeDialog';
import b from './Booking.module.css';
import s from './steps/FirstSteps.module.css';

const shortWhen = (instant, tz) => `${dateLabel(instant, tz, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeLabel(instant, tz)}`;

const shortWhenPlain = (instant, tz) => `${dateLabel(instant, tz, { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeLabel(instant, tz)}`;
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
  const [howMany, setHowMany] = useState(false);
  // Which way the steps slide: from the right going on, from the left going back.
  const [shownStep, setShownStep] = useState({ step, dir: 'forward' });
  if (shownStep.step !== step) setShownStep({ step, dir: step > shownStep.step ? 'forward' : 'back' });

  const root = (children, review = false) => (
    <div
      ref={rootRef}
      className={`${b.page}${review ? ` ${b.isReview}` : ''}`}
      data-k-skin="dec12"
      data-booking-flow=""
    >
      <UNSAFE_PortalProvider getContainer={() => rootRef.current}>{children}</UNSAFE_PortalProvider>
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
  const photo = therapist.profile_picture_url || therapist.cover_image_url || '';
  const firstName = therapist.first_name || name.split(' ')[0] || '';
  const role = therapist.designation || therapist.title || '';
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const planSessions = readType(plan || {}).sessions || 1;
  const sessions = pkgMode ? 1 : planSessions;
  const bill = bookingBill({ price: plan?.price, unit: f.unit, sessions, coupon: f.coupon, tax: f.tax, package: Boolean(pkgMode) });
  const planName = pkgMode
    ? `Session ${f.pkgSessionNo} of ${f.pkgTotal}`
    : !plan ? 'Not chosen yet'
      : sessions === 1 ? (f.isPsychiatrist ? 'Single consultation' : 'Single session') : `${sessions} session pack`;
  const clinicAddress = therapist.office_address || '';
  const review = !f.closed && !f.payFailed && step === 4 && !f.paidDone && !f.booked && !f.authLoading;

  const timePicker = (inSheet) => (
    <TimePicker
      title={inSheet ? '' : 'Pick a time'} firstName={firstName} zone={zone} onZone={inSheet ? undefined : () => f.setZoneOpen(true)}
      place={f.sessionPlace} onPlace={f.canMeetInPerson && !pkgMode ? f.choosePlace : undefined}
      placeName={therapist.city ? `Koott, ${therapist.city}` : 'Koott'}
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
      singles={f.singles} bundles={f.bundles} plan={plan} singleOf={f.singleOf} onPick={f.pickPlan}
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
        name={name}
        whenText={dateLabel(f.booked.startsAt, tz, { weekday: 'long', day: 'numeric', month: 'long' })}
        timeText={timeLabel(f.booked.startsAt, tz)}
        zoneText={zoneLabel(tz)}
        left={f.booked.left}
        onSessions={() => f.router.push('/profile/sessions')}
        onAnother={f.bookAnother}
      />
    );
  } else if (f.payFailed) {
    body = (
      <FailedState
        slotText={slot ? shortWhen(slot.startsAt, tz) : ''}
        planText={plan ? planName : ''}
        price={plan ? inr(bill.total) : ''}
        wasPrice={plan && bill.planTotal > bill.total ? inr(bill.planTotal) : ''}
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
        {!cameBack && !f.fullyBooked && <PromiseCards firstName={firstName} className={b.promises} />}
      </div>
    );
    if (f.fullyBooked) {
      bar = (
        <div className={b.barStack}>
          <Button size="lg" fullWidth href={whatsappUrl(`Hi Koott, please tell me when ${name} is free.`)} target="_blank" rel="noopener noreferrer">
            Tell me when {firstName} is free
          </Button>
          <Button size="lg" kind="ghost" fullWidth href="/book-malayali-psychologists">See similar therapists</Button>
        </div>
      );
    } else if (cameBack) {
      bar = (
        <div className={b.barRow}>
          <span className={b.barWhen}>
            <strong>{shortWhenPlain(slot.startsAt, tz)}</strong>
            <span>{f.minutes} min, {f.sessionPlace === 'in_person' ? 'in person' : 'online'}</span>
          </span>
          <Button size="lg" className={b.barButton} isDisabled={f.slotUnchecked} onPress={f.continueWithSlot}>Continue</Button>
        </div>
      );
    }
  } else if (step === 2) {
    const usesPack = f.planOffers.length > 0;
    body = (
      <div key="plan" className={swap}>
        <div className={b.planTop}>
          <div className={s.planHead}>
            <h1 className={b.stepTitle}>{usesPack ? 'Use your pack' : 'Choose a plan'}</h1>
            <button type="button" className={s.howMany} aria-haspopup="dialog" onClick={() => setHowMany(true)}>How many?</button>
          </div>
          <PlanChips slot={slot} tz={tz} place={f.sessionPlace} kind={kind} />
        </div>
        {f.nonClientSignedIn && (
          <p className={b.error}>
            You&apos;re signed in with a Koott staff account. Sessions are booked from a client account.{' '}
            <Button kind="ghost" size="sm" onPress={() => f.logout()}>Log out</Button> to book as a client.
          </p>
        )}
        {!f.packagesRead || f.resuming ? <PlanSkeleton /> : planStep}
        <PromiseCards firstName={firstName} className={b.promises} />
      </div>
    );
  } else if (review) {
    const payReady = slot && !f.slotUnchecked && plan && kind && f.sessionPlace && (f.sessionPlace === 'in_person' || f.sessionMode) && f.aboutReady;
    body = (
      <div key="review" className={`${swap} ${b.isReview}`}>
        <h1 ref={reviewHeading} tabIndex={-1} className={`${b.title} ${b.focusTarget}`}>{pkgMode ? 'Review' : 'Review and pay'}</h1>
        <ReviewStep
          name={name} photo={photo} role={role} initials={initials}
          onTherapist={() => f.router.push('/book-malayali-psychologists')}
          kind={kind} minutes={f.minutes} plan={plan} planName={planName} pkgMode={pkgMode} slot={slot} tz={tz} zone={zone}
          sessionPlace={f.sessionPlace} sessionMode={f.sessionMode} clinicAddress={clinicAddress}
          bill={bill} coupon={f.heldCoupon} couponNote={f.couponNote}
          onCoupon={() => { f.setCouponNote(''); f.setCouponOpen(true); }} onRemoveCoupon={f.removeCoupon}
          onEdit={f.openEdit}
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
        <Button size="lg" fullWidth isDisabled={f.confirming || !slot || f.slotUnchecked} onPress={f.confirmPackageSession}>
          <span key="confirm" className="km-swap">{f.confirming ? 'Booking…' : 'Confirm booking'}</span>
        </Button>
      );
    } else if (f.payBlocked) {
      /* create-order said PRICE_NOT_SET (story 12.1): no Pay to retry; the way on is chat. */
      bar = (
        <Button
          size="lg" fullWidth iconStart="message-circle-01"
          href={whatsappUrl(chatToBookText(name))} target="_blank" rel="noopener noreferrer"
        >
          <span key="chat" className="km-swap">Chat with us</span>
        </Button>
      );
    } else {
      bar = (
        <Button size="lg" fullWidth className={b.payButton} isDisabled={f.paying || !payReady || f.couponChecking} onPress={f.pay}>
          <span key="pay" className="km-swap">{f.paying ? 'Starting payment…' : `Pay ${inr(bill.total)}`}</span>
          <span className={`${b.sheen} km-loop-sheen`} aria-hidden="true" />
        </Button>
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
        <div className={b.column}>
          {showHeader && (
            review
              ? <StepHeader onBack={f.back} />
              : <StepHeader onBack={f.back} name={name} photo={photo} step={ring} steps={ring ? 3 : undefined} />
          )}
          {body}
          {bar && (
            <div className={`${b.bar}${review ? '' : ` ${b.isStep}`} km-sheet`} data-k-kb-bar="end">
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
        <BookedExit leaving={f.bookedLeaving} transition={f.bookedTransition}>
          <BookedState paidDone={f.paidDone} settled={f.bookedSettled} />
        </BookedExit>
      )}
      {f.payStage === 'confirming' && (
        <ConfirmingState name={name} photo={photo} slotText={slot ? shortWhen(slot.startsAt, tz) : ''} />
      )}
      {f.payStage && f.payStage !== 'confirming' && <PayingVeil stage={f.payStage} />}

      <ToastRegion className={b.toasts} />
      <HowManySheet open={howMany} onClose={() => setHowMany(false)} firstName={firstName} />
      <ZoneSheet open={f.zoneOpen} onClose={() => f.setZoneOpen(false)} zoneId={f.zoneId} onPick={f.chooseZone} />
      <CouponSheet
        open={f.couponOpen} onClose={() => { f.setCouponOpen(false); f.setCouponErr(''); }}
        text={f.couponText} onText={(t) => { f.setCouponText(t); f.setCouponErr(''); }}
        checking={f.couponState === 'checking'} error={f.couponErr}
        onApply={() => f.applyCoupon(Number(plan?.price || 0))}
      />
      <LeaveDialog
        open={Boolean(f.leaveAsk)} onStay={f.stayHere} review={step === 4} name={name}
        slotText={slot ? shortWhen(slot.startsAt, tz) : ''} onLeave={f.leaveTo} onPay={f.pay}
      />
      <WelcomeDialog welcome={f.welcome} onClose={() => f.setWelcome(null)} />

      <EditSheet open={Boolean(f.editing)} title={editTitle} onClose={() => f.setEditing(null)}>
        {f.editShown === 'type' && typeStep}
        {f.editShown === 'slot' && timePicker(true)}
        {f.editShown === 'plan' && (
          <>
            {f.typeChoices.length > 1 && <Button kind="quiet" size="sm" onPress={() => f.setEditing('type')}>Change session type</Button>}
            {!plan && <p className={b.note}>Plans are priced per session type, so choose one for this session.</p>}
            {planStep}
          </>
        )}
        {f.editShown === 'mode' && modeStep}
      </EditSheet>

      {/* The number check, as a bottom sheet over the plan step once a plan is picked.
          Closing it stays there, with everything kept. */}
      <PhoneOtpFlow
        open={f.phoneOpen && !f.closed && !f.paidDone && !f.booked && !f.packageParam}
        title="Enter your WhatsApp number"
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
