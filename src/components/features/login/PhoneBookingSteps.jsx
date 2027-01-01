'use client';

/**
 * Booking's phone check, as the 1 Jan 2027 design draws it (Figma 10902:7410 to 10902:8273).
 * Only the drawing: PhoneOtpFlow (look="booking") keeps the steps, the calls and the
 * countdown, and passes them in.
 *
 *   phone   "Let’s save your spot": country, number, "Send code"
 *   code    "Check your WhatsApp": the last digit submits; one line under the boxes says
 *           "New code in 0:27", "One moment" or what went wrong; when the time has run
 *           out, WhatsApp and SMS send a new one. The right code turns the boxes green,
 *           "You’re in. Welcome to Koott", and the flow goes on by itself (`welcomed`)
 *   locked  "Let’s pause for a bit": the care team, or another number
 *   about   "What should we call you?": name and email
 *
 * The sheet stands on the keyboard (lib/useKeyboardInset, called by PhoneOtpFlow).
 */

import clsx from 'clsx';
import Image from 'next/image';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { OtpField } from '@/components/primitives/OtpField';
import { Spinner } from '@/components/primitives/Spinner';
import { KoottGlass } from '@/components/composites/KoottGlass';
import { BookingSheet } from '@/components/features/booking/sheets/BookingSheet';
import { CONTACT, whatsappUrl } from '@/lib/contact';
import { ms } from '@/lib/motion';
import look from '@/components/features/booking/look/Look.module.css';
import { ContactForm } from './ContactForm';
import { contactFieldErrors, contactValid } from './AboutYouForm';
import { DIAL_COUNTRIES } from './dialCountries';
import s from './PhoneBookingSteps.module.css';

export const SHAKE_MS = ms.shake;
/** How long "You’re in" stays before the flow goes on (Figma 11029:10421). */
export const WELCOME_MS = 700;
export const NUMBER_TITLE = 'Let’s save your spot';
const PAUSE_TITLE = 'Let’s pause for a bit';
const mss = (left) => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;

/** What went wrong, in ink with the round mark (Figma 10902:7855), read out when it appears. */
function Problem({ children, centred = false }) {
  return (
    <p className={clsx(s.problem, centred && s.centred)} role="alert">
      <Icon name="alert-circle" size={16} tone="current" />
      <span>{children}</span>
    </p>
  );
}

export function PhoneBookingSteps({
  open, onClose, step, title, notice,
  country, dial, flag, phone, phoneOk, full, onCountry, onPhone, onSend, busy, err, note,
  channel, code, length, left, choosing, shaking, welcomed, firstBox, onCode, onCodeFull, onEditNumber,
  locked, about, aboutForm, aboutBox, onAbout, onCreate,
}) {
  const said = {
    phone: { title: title || NUMBER_TITLE, description: 'We’ll send a 6 digit code on WhatsApp.' },
    code: {
      title: channel === 'sms' ? 'Check your messages' : 'Check your WhatsApp',
      description: (
        <span className={s.sentTo}>
          <span>We sent a code to {full}</span>
          <button type="button" className={s.edit} aria-label="Change number" onClick={onEditNumber}>
            <Icon name="edit-02" size={16} tone="current" />
          </button>
        </span>
      ),
    },
    locked: { title: PAUSE_TITLE, hideTitle: true }, // drawn under the picture
    about: { title: 'What should we call you?' },
  }[step];
  const create = () => { if (aboutForm.check(contactFieldErrors(about))) onCreate(); };

  let body = null;
  if (step === 'phone') {
    body = (
      <form key="phone" className={`${s.step} ${s.phoneStep} km-swap`} noValidate onSubmit={(e) => { e.preventDefault(); onSend(); }}>
        {notice ? <p className={s.note} role="status">{notice}</p> : null}
        <div className={s.row}>
          <label className={s.country}>
            {country === 'IN'
              ? <Image src="/design/booking4/flag-in.svg" alt="" width={22} height={16} style={{ width: 22, height: 16 }} />
              : <span className={s.flag} aria-hidden="true">{flag}</span>}
            <span>{dial}</span>
            <Icon name="chevron-down" size={16} tone="current" className={s.chevron} />
            <select
              className="appearance-none" aria-label={`Country code (${dial})`} autoComplete="off" value={country}
              onChange={(e) => onCountry(e.target.value)}
            >
              {DIAL_COUNTRIES.map(([iso, d]) => <option key={iso} value={iso}>{iso} {d}</option>)}
            </select>
          </label>
          <input
            className={s.number} type="tel" name="tel" inputMode="tel" autoComplete="tel" enterKeyHint="send" autoFocus
            data-ios-own-size /* 17px: no zoom on iPhone, and drawn so (styles/ios-fields.css) */
            aria-label={`WhatsApp number (${dial})`} placeholder="WhatsApp number"
            value={phone} onChange={(e) => onPhone(e.target.value)}
          />
        </div>
        {err ? <Problem>{err}</Problem> : null}
        <Button type="submit" kind="book" size="lg" fullWidth className={look.main} isDisabled={!phoneOk} loading={busy}>Send code</Button>
        <p className={look.terms}>
          By continuing you agree to our <a href="/terms-and-conditions" target="_blank" rel="noreferrer">Terms</a> and{' '}
          <a href="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</a>.
        </p>
      </form>
    );
  } else if (step === 'code') {
    body = (
      <div key="code" className={`${s.step} km-swap`}>
        <OtpField
          label="Code" hideLabel length={length} value={code} onChange={onCode} onComplete={onCodeFull}
          isReadOnly={busy || shaking || welcomed} inputRef={firstBox}
          className={clsx(s.boxes, shaking && s.shake, welcomed && s.welcomed)}
        />
        {note ? <p className={s.note}>{note}</p> : null}
        {err && !busy ? <Problem centred>{err}</Problem> : null}
        {busy && !welcomed && code.length === length ? (
          <p className={clsx(s.line, s.checking)} role="status"><Spinner size={20} />One moment</p>
        ) : null}
        {welcomed ? (
          <p className={clsx(s.line, s.youreIn, 'km-swap')} role="status">
            <Image src="/design/koott/booked-mark-sm.svg" alt="" width={24} height={24} style={{ width: 24, height: 24 }} unoptimized />
            You’re in. Welcome to Koott
          </p>
        ) : null}
        {!err && !busy && !welcomed && !choosing && left > 0 ? <p className={s.line}>New code in {mss(left)}</p> : null}
        {choosing && !shaking && !welcomed && !(busy && code.length === length) ? (
          <div className={s.again}>
            <p className={clsx(s.line, s.againLabel)} id="book-code-again">No code yet? Get a new one by</p>
            <div className={s.channels} role="group" aria-labelledby="book-code-again">
              <Button kind="quiet" className={s.channel} isDisabled={busy} onPress={() => onSend('whatsapp')}>WhatsApp</Button>
              <Button kind="quiet" className={s.channel} isDisabled={busy} onPress={() => onSend('sms')}>SMS</Button>
            </div>
          </div>
        ) : null}
      </div>
    );
  } else if (step === 'locked') {
    body = (
      <div key="locked" className={`${s.step} ${s.locked} km-swap`}>
        <KoottGlass name="private" size={56} />
        <div className={s.lockedWords}>
          <p className={s.lockedTitle} aria-hidden="true">{PAUSE_TITLE}</p>
          <p className={s.lockedText}>You can get a new code in {locked}. We’ve saved your plan and time.</p>
        </div>
        <div className={look.buttons}>
          <Button
            kind="quiet" size="lg" fullWidth className={look.black}
            href={whatsappUrl('Hi Koott, I can’t get my code to book a session.')} target="_blank" rel="noreferrer"
            aria-label={`Chat with us on WhatsApp, ${CONTACT.phone}`}
          >
            Chat with us
          </Button>
          <Button kind="quiet" size="lg" fullWidth className={look.quiet} onPress={onEditNumber}>Use another number</Button>
        </div>
      </div>
    );
  } else {
    body = (
      <form key="about" ref={aboutBox} className={`${s.step} km-swap`} noValidate onSubmit={(e) => { e.preventDefault(); if (!busy) create(); }}>
        <ContactForm value={about} onChange={onAbout} form={aboutForm} />
        {err ? <Problem>{err}</Problem> : null}
        <Button type="submit" kind="book" size="lg" fullWidth className={look.main} softDisabled={!contactValid(about)} loading={busy}>
          Continue
        </Button>
      </form>
    );
  }

  return (
    <BookingSheet isOpen={open} onClose={onClose} {...said}>
      <div data-login-flow="" data-login-step={step}>
        {body}
      </div>
    </BookingSheet>
  );
}

export default PhoneBookingSteps;
