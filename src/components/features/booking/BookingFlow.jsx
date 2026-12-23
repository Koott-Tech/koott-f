'use client';

/**
 * Booking (/book/<slug>) on the 12 Dec design (story 3.3; Figma "Booking Flow"
 * 7858:85648), on shared parts and CSS Modules. The steps:
 *
 *   phone        PhoneOtpFlow over the first step (an existing number signs in; a new
 *                one fills "A little about you" there and gets an account)
 *   0 type       What kind of session (individual / couple / Others → WhatsApp;
 *                psychiatrists: 15 / 30-min consultations)
 *   2 plan       Packages / Single
 *   1 slot       the day strip, "View more dates", the free starts in the chosen zone
 *                (IST by default); then the session mode over it (modeOpen)
 *   3 about      Booking for: Myself, or someone else
 *   4 review     Review and pay; each row opens its step in a sheet
 *
 * A package already held (?package=) runs slot → review → Confirm booking. The state
 * and behaviour are in useBookingFlow and usePayment; this file draws them. The root
 * carries data-k-skin="dec12", and every sheet portals inside it.
 */

import { useRef } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import AuthModal from '@/components/features/login/AuthModal';
import SlotUnavailablePopup from '@/components/features/booking/SlotUnavailablePopup';
import PhoneOtpFlow from '@/components/features/login/PhoneOtpFlow';
import { StepHeader } from '@/components/composites/StepHeader';
import { Button } from '@/components/primitives/Button';
import { useFormErrors } from '@/components/primitives/Field';
import { aboutFieldErrors } from '@/components/features/login/AboutYouForm';
import { analyticsContext, track, trackPopup } from '@/analytics';
import { bookingBill } from '@/lib/bookingPrice';
import { whatsappUrl } from '@/lib/contact';
import { chatToBookText } from '@/lib/orderRefusal';
import { zoneById } from '@/lib/bookingZones';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { inr } from '@/lib/format';
import { lengthLabel } from '@/lib/sessionLengths';
import { dateLabel, timeLabel, zoneLabel } from '@/lib/sessionSlots';
import { readType, someoneFieldErrors } from './constants';
import { useBookingFlow } from './useBookingFlow';
import { BookingSummary } from './BookingSummary';
import { TypeStep } from './steps/TypeStep';
import { PlanBadge, PlanStep } from './steps/PlanStep';
import { SlotStep } from './steps/SlotStep';
import { ModeStep } from './steps/ModeStep';
import { BookingForStep } from './steps/BookingForStep';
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
import { ZoneSheet } from './sheets/ZoneSheet';
import { LeaveDialog } from './sheets/LeaveDialog';
import { WelcomeDialog } from './sheets/WelcomeDialog';
import b from './Booking.module.css';

const shortWhen = (instant, tz) => `${dateLabel(instant, tz, { weekday: 'short', day: 'numeric', month: 'short' })} · ${timeLabel(instant, tz)}`;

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
  // D4.2 (B3): Booking for's errors, each under its field.
  const aboutForm = useFormErrors();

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

  if (f.loadErr || !therapist) {
    return root(<div className={b.column}><p className={`${b.note} ${b.loading}`}>{f.loadErr || 'Loading…'}</p></div>);
  }

  const name = f.name;
  const photo = therapist.profile_picture_url || therapist.cover_image_url || '';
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
  const stepMode = !f.payFailed && f.modeOpen;

  const slotStep = (inSheet) => (
    <SlotStep
      todayKey={f.todayKey} stripDays={f.stripDays} stripBusy={f.stripBusy} freeOn={f.freeOn}
      day={f.day} onDay={(k) => f.showDay(k)} collapsed={f.collapsed} onClearPicked={f.clearPickedDay}
      monthOpen={f.monthOpen} onToggleMonth={() => f.setMonthOpen((v) => !v)}
      month={f.month} onMonth={(d) => f.setMonth(new Date(f.month.getFullYear(), f.month.getMonth() + d, 1))}
      openDays={f.openDays} daysBusy={f.daysBusy} daysErr={f.daysErr} onMonthDay={(k) => f.showDay(k, true)}
      soonErr={f.soonErr} onRetry={f.retrySoon} slot={slot} onPick={f.chooseSlot}
      zone={zone} onZone={inSheet ? null : () => f.setZoneOpen(true)}
    />
  );
  const planStep = (
    <PlanStep
      singles={f.singles} bundles={f.bundles} mode={f.mode} onMode={f.setMode}
      shown={f.shown} plan={plan} unit={f.unit} isPsychiatrist={f.isPsychiatrist} onPick={f.pickPlan}
      offers={f.editing ? null : f.planOffers} onPickOwned={f.pickOwnedPlan}
    />
  );
  const modeStep = (
    <ModeStep
      place={f.sessionPlace} mode={f.sessionMode} onPlace={f.choosePlace} onMode={f.chooseCallMode}
      onInPerson={f.confirmInPerson} address={clinicAddress} mapUrl={therapist.office_maps_url}
    />
  );
  const typeStep = <TypeStep choices={f.typeChoices} kind={kind} onChoose={f.chooseKind} />;

  /* D7a (MO2 gaps 9, 10), presentation only. A step's body is keyed by its step
     and fades in with .km-swap (200 ms; a plain fade under reduced motion) instead
     of popping. The sticky bar under Continue and Pay is one element after the
     body, so it stays mounted from Booking for to Review: it slides up once, on the
     drawer curve over 400 ms (.km-sheet), and only its label crosses over
     (Continue → Pay), keyed by what the button does. */
  const swap = `${b.content} km-swap`;
  let body;
  let bar = null;
  if (f.closed) {
    body = <NotBookable name={name} text={f.closed.text} paid={f.closed.paid} />;
  } else if (f.authLoading) {
    body = <p className={`${b.note} ${b.loading}`}>Loading…</p>;
  } else if (f.packageParam && !pkgMode) {
    body = (
      <div className={b.content}>
        <p className={f.pkgErr ? b.error : b.note}>{f.pkgErr || 'Loading your package…'}</p>
        {f.pkgErr && (
          !f.isAuthenticated() ? <Button onPress={() => f.setAuthOpen(true)}>Log in</Button>
            : f.pkgUnread ? <Button onPress={f.readPackageAgain}>Try again</Button>
              : <Button href="/profile/packages">My Packages</Button>
        )}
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
  } else if (stepMode) {
    body = (
      <div key="mode" className={swap}>
        <h1 className={b.title}>How would you like to talk?</h1>
        {modeStep}
      </div>
    );
  } else if (step === 0) {
    body = (
      <div key="type" className={swap}>
        <h1 className={b.title}>What kind of session are you looking for?</h1>
        {typeStep}
      </div>
    );
  } else if (step === 2) {
    body = (
      <div key="plan" className={swap}>
        <div className={b.planHead}>
          <h1 className={b.title}>Select session plan</h1>
          <PlanBadge length={kind ? lengthLabel(f.minutes) : ''} plan={plan} isPsychiatrist={f.isPsychiatrist} />
        </div>
        {planStep}
      </div>
    );
  } else if (step === 1) {
    body = (
      <div key="slot" className={swap}>
        <h1 className={b.title}>Select slot</h1>
        {f.slotNotice && (
          <SlotUnavailablePopup
            reason={f.slotNotice}
            lostLabel={f.lostSlot ? `${dateLabel(f.lostSlot.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' })}, ${timeLabel(f.lostSlot.startsAt, tz)}` : ''}
            suggestDate={f.slotSuggestion ? dateLabel(f.slotSuggestion.startsAt, tz, { weekday: 'short', day: 'numeric', month: 'short' }) : ''}
            suggestTime={f.slotSuggestion ? timeLabel(f.slotSuggestion.startsAt, tz) : ''}
            searching={!f.slotSuggestion && f.daysBusy}
            onTake={() => { trackPopup('slot_unavailable', 'take_suggestion'); f.takeSuggestedSlot(); }}
            onSeeOthers={() => { trackPopup('slot_unavailable', 'pick_another'); f.setSlotNotice(''); }}
            onClose={() => { trackPopup('slot_unavailable', 'dismissed'); f.setSlotNotice(''); }}
          />
        )}
        {slotStep(false)}
      </div>
    );
  } else if (step === 3) {
    body = (
      <div key="about" className={swap}>
        <h1 className={b.title}>Booking for</h1>
        <BookingForStep
          about={f.about} onAbout={(v) => { f.setAboutErr(''); f.setAbout((a) => ({ ...a, ...v })); }}
          emailLocked={f.emailLocked} askEmail={f.askEmail}
          who={f.who} onWho={(w) => { f.setAboutErr(''); f.setWho(w); }}
          someone={f.someone} onSomeone={(v) => { f.setAboutErr(''); f.setSomeone(v); }}
          form={aboutForm}
        />
        {f.nonClientSignedIn && (
          <p className={b.error}>
            You&apos;re signed in with a Koott staff account. Sessions are booked from a client account.{' '}
            <Button kind="ghost" size="sm" onPress={() => f.logout()}>Log out</Button> to book as a client.
          </p>
        )}
        {f.aboutErr && <p className={b.error} role="alert">{f.aboutErr}</p>}
      </div>
    );
    /* D4.2 (B3): looks disabled until the details are complete but stays pressable:
       a press shows every error and focuses the first; continueAbout only runs
       (and still checks everything itself) when none is left. */
    bar = (
      <Button
        size="lg" fullWidth
        isDisabled={f.aboutBusy || f.nonClientSignedIn}
        softDisabled={!f.aboutReady}
        loading={f.aboutBusy}
        onPress={() => {
          const errors = {
            ...aboutFieldErrors(f.about, { showEmail: f.askEmail, emailLocked: f.emailLocked }),
            ...(f.who === 'someone' ? someoneFieldErrors(f.someone) : {}),
          };
          if (!aboutForm.check(errors)) return;
          f.continueAbout();
        }}
      >
        <span key="continue" className="km-swap">{f.aboutBusy ? 'Saving…' : 'Continue'}</span>
      </Button>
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

  const showHeader = !f.paidDone && !f.booked && !f.authLoading;
  const showAside = !f.closed && !f.payFailed && step < 4 && !f.modeOpen && !f.paidDone && !f.booked;
  const editTitle = { type: 'Session type', slot: 'Date and time', plan: 'Session plan', mode: 'How would you like to talk?' }[f.editShown] || '';

  return root(
    <>
      <div className={`${b.layout}${showAside ? '' : ` ${b.isSingle}`}`}>
        <div className={b.column}>
          {showHeader && (
            review
              ? <StepHeader onBack={f.back} />
              : <StepHeader onBack={f.back} name={name} photo={photo} />
          )}
          {body}
          {bar && (
            <div className={`${b.bar} km-sheet`} data-k-kb-bar="end">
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
        {f.editShown === 'slot' && slotStep(true)}
        {f.editShown === 'plan' && (
          <>
            <Button kind="quiet" size="sm" onPress={() => f.setEditing('type')}>Change session type</Button>
            {!plan && <p className={b.note}>Plans are priced per session type, so choose one for this session.</p>}
            {planStep}
          </>
        )}
        {f.editShown === 'mode' && modeStep}
      </EditSheet>

      {/* The number check, as a bottom sheet over the first step. Closing it leaves the
          booking: back through in-app history, else the therapist's profile (3.12). */}
      <PhoneOtpFlow
        open={Boolean(therapist) && !f.closed && f.needsPhone && !f.authLoading && !f.paidDone && !f.booked && !f.packageParam}
        title="Enter your WhatsApp number"
        onClose={f.leave}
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
