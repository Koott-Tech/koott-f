'use client';

/**
 * Booking's phone check, as the 31 Dec design draws it (Figma 10902:7410 to 10902:8273).
 * Only the drawing: PhoneOtpFlow (look="booking") keeps the steps, the calls and the
 * countdown, and passes them in.
 *
 *   phone   "Where should we send your link?": country, number, "Send code"
 *   code    "Enter the code": the last digit submits; one line under the boxes says
 *           "Send again in 0:27", "Checking" or what went wrong; when the time has run
 *           out, WhatsApp and SMS send a new one
 *   locked  "Too many tries": the care team, or another number
 *   about   "What should Irene call you?": name and email
 *
 * The sheet stands on the keyboard (lib/useKeyboardInset, called by PhoneOtpFlow).
 */

import clsx from 'clsx';
import Image from 'next/image';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { OtpField } from '@/components/primitives/OtpField';
import { Spinner } from '@/components/primitives/Spinner';
import { BookingSheet } from '@/components/features/booking/sheets/BookingSheet';
import { CONTACT, whatsappUrl } from '@/lib/contact';
import { ms } from '@/lib/motion';
import look from '@/components/features/booking/look/Look.module.css';
import { ContactForm } from './ContactForm';
import { contactFieldErrors, contactValid } from './AboutYouForm';
import { DIAL_COUNTRIES } from './dialCountries';
import s from './PhoneBookingSteps.module.css';

export const SHAKE_MS = ms.shake;
export const NUMBER_TITLE = 'Where should we send your link?';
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
  open, onClose, step, title, notice, firstName,
  country, dial, flag, phone, phoneOk, full, onCountry, onPhone, onSend, busy, err, note,
  channel, code, length, left, choosing, shaking, firstBox, onCode, onCodeFull, onEditNumber,
  locked, about, aboutForm, aboutBox, onAbout, onCreate,
}) {
  const said = {
    phone: { title: title || NUMBER_TITLE, description: 'We’ll WhatsApp a code to check it’s you.' },
    code: {
      title: 'Enter the code',
      description: (
        <span className={s.sentTo}>
          <span>Sent {channel === 'sms' ? 'by SMS' : 'on WhatsApp'} to {full}</span>
          <button type="button" className={s.edit} aria-label="Change number" onClick={onEditNumber}>
            <Icon name="edit-02" size={16} tone="current" />
          </button>
        </span>
      ),
    },
    locked: { title: 'Too many tries', hideTitle: true }, // drawn under the padlock
    about: { title: firstName ? `What should ${firstName} call you?` : 'What should we call you?' },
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
          isReadOnly={busy || shaking} inputRef={firstBox} className={clsx(s.boxes, shaking && s.shake)}
        />
        {note ? <p className={s.note}>{note}</p> : null}
        {err && !busy ? <Problem centred>{err}</Problem> : null}
        {busy && code.length === length ? (
          <p className={clsx(s.line, s.checking)} role="status"><Spinner size={20} />Checking</p>
        ) : null}
        {!err && !busy && !choosing && left > 0 ? <p className={s.line}>Send again in {mss(left)}</p> : null}
        {choosing && !shaking && !(busy && code.length === length) ? (
          <div className={s.again}>
            <p className={clsx(s.line, s.againLabel)} id="book-code-again">Didn’t get it? Send again by</p>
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
        <Image src="/design/objects/lock.webp" alt="" width={92} height={92} style={{ width: 92, height: 92, mixBlendMode: 'multiply' }} unoptimized />
        <div className={s.lockedWords}>
          <p className={s.lockedTitle} aria-hidden="true">Too many tries</p>
          <p className={s.lockedText}>Ask for a new code in {locked}. Your plan and time are saved.</p>
        </div>
        <div className={look.buttons}>
          <Button
            kind="quiet" size="lg" fullWidth className={look.black}
            href={whatsappUrl('Hi Koott, I can’t get my code to book a session.')} target="_blank" rel="noreferrer"
            aria-label={`Chat with our care team on WhatsApp, ${CONTACT.phone}`}
          >
            Chat with our care team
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
          Continue to review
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
