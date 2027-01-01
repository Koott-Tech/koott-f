'use client';

/**
 * Phone verification (story 3.4) — the 12 Dec Figma, section Login (7858:83253).
 * One flow for signing in (LoginSheet, the full-page /login) and for the booking
 * flow's number check.
 *
 *   phone  "Enter your WhatsApp number" (7858:83254); "Try another way" switches to
 *          SMS, then to the email form (onEmailMode)    → POST /phone-verification/send
 *   code   six boxes, "We've sent a 6-digit code to {number} via WhatsApp." and the
 *          resend countdown (7858:84100); a dark spinner in the lime Login while
 *          checking (7858:84488); red boxes, "That code does not match. Retry
 *          again." and Resend on a wrong code (7858:84877)
 *                                                       → POST /phone-verification/verify
 *          When the countdown has run out, or after Resend on a wrong code: "Resend
 *          the code on" with SMS and WhatsApp chips (10280:30363); a chip sends a new
 *          code on that channel and the countdown starts again.
 *   about  first time on this number (7858:85266) → AboutYouForm
 *                                                 → POST /phone-verification/create-account
 *
 * A number that already has an account signs straight in (backend afterVerified).
 * A signed-in client gets the number attached to their account instead (the session
 * cookie goes with the call, lib/api).
 *
 * variant="sheet" (default): the shared Sheet, in its own data-k-skin="dec12" scope
 * on <body> (the sheet opens over pages that are not re-scoped).
 * variant="page": the full-page /login (10280:31284, 10280:31541): a round Back
 * (`onBack`), the koott logo over the phone step, the OTP icon over the code step,
 * the buttons straight after the content. The page puts the dec12 scope on its root.
 *
 * look="booking" (the 1 Jan 2027 design, Figma 10902:7410 to 11029:10421; the sheet variant only):
 * the same calls, drawn by PhoneBookingSteps. The last digit submits (no button); a wrong
 * code shakes once and clears; too many tries is its own step ("locked"); a new person
 * gives a name and an email. The login keeps the look above.
 *
 * onDone({ auth?, phone, token, name?, found?, created?, attached? }) when the flow ends.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { UNSAFE_PortalProvider } from 'react-aria';
import { Logo } from '@/components/primitives/Logo';
import { Button } from '@/components/primitives/Button';
import { Chip } from '@/components/primitives/Chip';
import { Icon } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import { OtpField } from '@/components/primitives/OtpField';
import { Sheet } from '@/components/primitives/Sheet';
import { checkoutApi } from '@/lib/api/client';
import { useKeyboardInset } from '@/lib/useKeyboardInset';
import { useFormErrors } from '@/components/primitives/Field';
import AboutYouForm, { EMPTY_ABOUT, aboutFieldErrors, aboutProblem, aboutValid, contactProblem } from './AboutYouForm';
import { DIAL_COUNTRIES } from './dialCountries';
import { PhoneBookingSteps, SHAKE_MS, WELCOME_MS } from './PhoneBookingSteps';
import { lockedFor, parseTypedNumber } from './phoneNumber';
import { useWebOtp } from './useWebOtp';
import styles from './PhoneOtpFlow.module.css';

// SMS has a backend channel now: test mode takes the test code; real mode answers
// 503 SMS_UNAVAILABLE until a provider is wired.
export const SMS_READY = true;
const CODE_LEN = 6; // what a real code is; test modes may send a shorter one
export const WRONG_CODE = 'That code does not match. Retry again.';
export const SHEET_NAME = 'Sign in to Koott';
export const TITLE_WHATSAPP = 'Enter your WhatsApp number';
export const TITLE_SMS = 'Enter your phone number';

const digitsOnly = (v, max) => String(v || '').replace(/\D/g, '').slice(0, max);
const spaced = (v, iso) => (iso === 'IN' && v.length > 5 ? `${v.slice(0, 5)} ${v.slice(5)}` : v);
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const fixMessage = (m) => (/^That code does not match/i.test(m || '') ? WRONG_CODE : m);

/** A message under a step, in the error look, read out when it appears. */
function Problem({ children }) {
  return (
    <p className={styles.problem} role="alert">
      <Icon name="alert-circle" size={16} tone="current" />
      <span>{children}</span>
    </p>
  );
}

/**
 * The sheet's own 12 Dec scope: a div on <body> carrying data-k-skin="dec12",
 * which the sheet portals into (UNSAFE_PortalProvider). It is made the first time
 * the sheet opens and kept, so the sheet can still slide away.
 */
function Dec12Scope({ active, children }) {
  const [used, setUsed] = useState(false);
  const [box, setBox] = useState(null);
  useEffect(() => { if (active) setUsed(true); }, [active]);
  if (!used || typeof document === 'undefined') return null;
  return createPortal(
    <div data-k-skin="dec12" data-login-scope="" ref={setBox}>
      {box ? <UNSAFE_PortalProvider getContainer={() => box}>{children}</UNSAFE_PortalProvider> : null}
    </div>,
    document.body,
  );
}

export default function PhoneOtpFlow({
  open,
  onClose,
  onDone,
  onEmailMode,           // "Try another way" on the SMS screen; without it, back to WhatsApp
  onCodeVerified,        // analytics hook: the code checked out
  onCodeFailed,          // analytics hook: a wrong or expired code
  title,                 // the WhatsApp step's heading (and the sheet's name); BookingGate passes one
  notice,
  verifyExtras,          // extra fields for /verify (psychologistId, analytics)
  createExtras,          // extra fields for /create-account (psychologistId)
  variant = 'sheet',     // 'sheet' | 'page'
  onBack,                // the page's round Back
  look = 'login',        // 'login' | 'booking'
}) {
  const booking = look === 'booking';
  const isPage = variant === 'page';
  const live = isPage || Boolean(open);
  const [step, setStep] = useState('phone'); // phone | code | about, and booking's locked
  const [channel, setChannel] = useState('whatsapp');
  const [country, setCountry] = useState('IN');
  const [phone, setPhone] = useState('');
  const [len, setLen] = useState(CODE_LEN);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [wrong, setWrong] = useState(false); // the error is about the code itself: red boxes
  const [choosing, setChoosing] = useState(false); // "Resend the code on" SMS / WhatsApp
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(0);
  const [verified, setVerified] = useState(null); // the /verify answer for a new number
  const [about, setAbout] = useState(EMPTY_ABOUT);
  const [shaking, setShaking] = useState(false); // booking: the wrong code's one shake
  const [welcomed, setWelcomed] = useState(null); // booking: the right code's answer, while "You're in" stays
  const [locked, setLocked] = useState(null); // booking: too many tries, { minutes }
  // D4.1 (B1): the sheet's foot rides above the iOS keyboard while the sheet is open.
  useKeyboardInset({ enabled: live && !isPage });
  // D4.2 (B3): "A little about you" shows each field's error under it.
  const aboutForm = useFormErrors();
  const resetAboutErrors = aboutForm.reset;
  const firstBox = useRef(null);
  const aboutBox = useRef(null);
  const sent = useRef(false); // a code went out: the countdown running out opens the chooser

  const dial = (DIAL_COUNTRIES.find((c) => c[0] === country) || DIAL_COUNTRIES[0])[1];
  const maxLen = country === 'IN' ? 10 : 14;
  const phoneOk = country === 'IN' ? phone.length === 10 : phone.length >= 6;
  const e164 = `${dial}${phone}`;

  // The shake ends: the boxes empty and take the code again, the message stays.
  useEffect(() => {
    if (!shaking) return undefined;
    const t = setTimeout(() => {
      setShaking(false); setCode('');
      setTimeout(() => firstBox.current?.focus(), 0);
    }, SHAKE_MS);
    return () => clearTimeout(t);
  }, [shaking]);

  /* "You're in" stays for its 700 ms, then: in with a known number, or the name for a new one. */
  const goOnFrom = useRef(null);
  useEffect(() => {
    goOnFrom.current = (d) => {
      if ((d.found && d.auth?.user) || d.attached) { onDone?.(d); return; }
      setVerified(d);
      setStep('about');
    };
  });
  useEffect(() => {
    if (!welcomed) return undefined;
    const t = setTimeout(() => { setWelcomed(null); goOnFrom.current(welcomed); }, WELCOME_MS);
    return () => clearTimeout(t);
  }, [welcomed]);

  /* each opening starts on the phone step, WhatsApp first */
  useEffect(() => {
    if (!live) return;
    setStep('phone'); setChannel('whatsapp'); setLen(CODE_LEN); setCode('');
    setErr(''); setWrong(false); setChoosing(false); setNote(''); setBusy(false);
    setVerified(null); setAbout(EMPTY_ABOUT); sent.current = false;
    setShaking(false); setWelcomed(null); setLocked(null);
    resetAboutErrors();
  }, [live, resetAboutErrors]);

  useEffect(() => {
    if (!left) return undefined;
    const t = setTimeout(() => setLeft((s) => Math.max(s - 1, 0)), 1000);
    return () => clearTimeout(t);
  }, [left]);

  // The countdown ran out on the code step: the visitor picks how the next code comes.
  useEffect(() => {
    if (left === 0 && step === 'code' && sent.current && !wrong) setChoosing(true);
  }, [left, step, wrong]);

  useEffect(() => {
    if (step === 'code') firstBox.current?.focus();
    // A little about you: the name first (the code boxes that had focus are gone).
    if (step === 'about') aboutBox.current?.querySelector('input')?.focus();
  }, [step]);

  const post = useCallback(async (path, body) => {
    const res = await checkoutApi.phone(path, body);
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      const e = new Error(json.message || 'Something went wrong. Please try again.');
      e.code = json.code; e.retryAfter = json.retryAfter;
      throw e;
    }
    return json.data || {};
  }, []);

  const send = async (via = channel) => {
    if (!phoneOk || busy) return;
    setBusy(true); setErr(''); setWrong(false); setNote('');
    try {
      const d = await post('send', { phone: e164, channel: via });
      setChannel(via);
      // Test modes (PHONE_OTP_DEV_ECHO / _TEST_NUMBERS / _ANY_NUMBER) answer with the code.
      const n = d.devCode ? String(d.devCode).length : CODE_LEN;
      sent.current = true;
      setLen(n); setStep('code'); setCode(''); setChoosing(false); setLeft(d.resendAfter || 30);
      if (d.devCode) setNote(`Test mode — nothing was sent. Your code is ${d.devCode}.`);
      setTimeout(() => firstBox.current?.focus(), 0);
    } catch (e) {
      // No SMS provider in real mode: say so, and the next try goes on WhatsApp again
      // (on the code step the WhatsApp chip stays usable).
      if (e.code === 'SMS_UNAVAILABLE') setChannel('whatsapp');
      const wait = booking && lockedFor(e);
      if (wait) { setLocked(wait); setStep('locked'); return; }
      setErr(e.message);
      if (e.retryAfter) { setChoosing(false); setLeft(e.retryAfter); }
    } finally { setBusy(false); }
  };

  const verify = async (value = code) => {
    if (value.length !== len || busy) return;
    setBusy(true); setErr(''); setWrong(false);
    try {
      const d = await post('verify', { phone: e164, code: value, ...(verifyExtras || {}) });
      onCodeVerified?.(d);
      if (booking) { setWelcomed(d); return; }
      if (d.found && d.auth?.user) { onDone?.({ ...d, auth: d.auth }); return; }
      if (d.attached) { onDone?.(d); return; }
      setVerified(d);
      setStep('about');
    } catch (e) {
      // The wrong code stays on screen in red, as the design draws it; the next
      // digit typed starts a fresh code (OtpField restartOnType).
      onCodeFailed?.(e);
      if (booking) {
        const wait = lockedFor(e);
        if (wait) { setLocked(wait); setStep('locked'); return; }
        // A code that does not match is said in the design's words; anything else (an
        // expired code, no connection) in the server's.
        const mismatch = /^That code does not match/i.test(e.message || '');
        setErr(mismatch ? 'Not quite. Have another look' : e.message);
        setShaking(true);
        return;
      }
      setErr(fixMessage(e.message));
      setWrong(true);
      firstBox.current?.focus();
    } finally { setBusy(false); }
  };

  /** Resend after a wrong code: the boxes empty and the chooser shows. */
  const openChooser = () => {
    setErr(''); setWrong(false); setCode(''); setChoosing(true);
    firstBox.current?.focus();
  };

  const createAccount = async () => {
    const problem = booking ? contactProblem(about) : aboutProblem(about);
    if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      const d = await post('create-account', {
        phoneToken: verified?.token,
        name: about.name.trim(),
        email: about.email.trim(),
        ...(booking ? {} : { yearOfBirth: Number(about.year), gender: about.gender || undefined }),
        ...(createExtras || {}),
      });
      if (d.auth?.user) onDone?.({ ...verified, auth: d.auth, created: d.created, about });
    } catch (e) {
      if (e.code === 'PHONE_NOT_VERIFIED') { setStep('phone'); setVerified(null); }
      setErr(e.code === 'EMAIL_EXISTS'
        ? 'That email already has a Koott account. Please use another address.'
        : e.message);
    } finally { setBusy(false); }
  };

  // A code texted to this phone fills itself in where the browser can read it (WebOTP).
  useWebOtp({
    enabled: booking && live && step === 'code' && channel === 'sms' && !busy && !welcomed,
    length: len,
    onCode: (c) => { setCode(c); verify(c); },
  });

  const onWhatsapp = channel === 'whatsapp';
  const full = `${dial} ${spaced(phone, country)}`;
  const flag = (DIAL_COUNTRIES.find((c) => c[0] === country) || [])[2];
  const sheetName = title || SHEET_NAME;

  const tryAnother = () => {
    setErr('');
    if (onWhatsapp) setChannel('sms');
    else if (onEmailMode) onEmailMode();
    else setChannel('whatsapp');
  };

  if (booking) {
    return (
      <Dec12Scope active={live}>
        <PhoneBookingSteps
          open={live} onClose={onClose} step={step} title={title} notice={notice}
          country={country} dial={dial} flag={flag} phone={spaced(phone, country)} phoneOk={phoneOk} full={full}
          onCountry={(iso) => { setErr(''); setCountry(iso); setPhone((p) => p.slice(0, iso === 'IN' ? 10 : 14)); }}
          onPhone={(text) => {
            const typed = parseTypedNumber(text, country, DIAL_COUNTRIES);
            setErr(''); setCountry(typed.country); setPhone(typed.phone);
          }}
          onSend={send} busy={busy} err={err} note={note}
          channel={channel} code={code} length={len} left={left} choosing={choosing} shaking={shaking} welcomed={Boolean(welcomed)} firstBox={firstBox}
          onCode={(c) => { if (!busy && !shaking && !welcomed) { setErr(''); setCode(c); } }}
          onCodeFull={(c) => { if (!busy && !shaking && !welcomed) verify(c); }}
          onEditNumber={() => {
            setStep('phone'); setErr(''); setNote(''); setCode(''); setChoosing(false); setLocked(null); setShaking(false);
          }}
          locked={locked}
          about={about} aboutForm={aboutForm} aboutBox={aboutBox}
          onAbout={(v) => { setErr(''); setAbout(v); }} onCreate={createAccount}
        />
      </Dec12Scope>
    );
  }

  /* The country picker and the number: this flow's own markup. PhoneField draws
     "+91" in a Select and has its own country list; the frame draws the flag and
     the ISO code, and the list must not change (E1 question 5). */
  const phoneRow = (
    <div className={styles.phone}>
      <label className={styles.country}>
        {country === 'IN'
          ? <img src="/design/login3/flag-in.svg" alt="" width={22} height={22} style={{ width: 22, height: 22 }} />
          : <span className={styles.flag} aria-hidden="true">{flag}</span>}
        <b>{country}</b>
        <Icon name="chevron-down" size={16} tone="muted" />
        <select
          className="appearance-none"
          aria-label={`Country code (${dial})`}
          value={country}
          onChange={(e) => { setErr(''); setCountry(e.target.value); setPhone((p) => p.slice(0, e.target.value === 'IN' ? 10 : 14)); }}
        >
          {DIAL_COUNTRIES.map(([iso, d]) => <option key={iso} value={iso}>{iso} {d}</option>)}
        </select>
      </label>
      <div className={styles.number}>
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          data-ios-own-size /* 18px: keeps it on iPhone (styles/ios-fields.css) */
          aria-label={`${onWhatsapp ? 'WhatsApp' : 'Mobile'} number (${dial})`}
          placeholder={country === 'IN' ? '98765 43210' : 'Phone number'}
          value={spaced(phone, country)}
          onChange={(e) => { setErr(''); setPhone(digitsOnly(e.target.value, maxLen)); }}
          onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
        />
      </div>
    </div>
  );

  const intro = (heading, sub) => (
    <div className={styles.intro}>
      <h2 className={styles.title}>{heading}</h2>
      {sub ? <p className={styles.sub}>{sub}</p> : null}
      {notice && step === 'phone' ? <p className={styles.note} role="status">{notice}</p> : null}
    </div>
  );

  /* D7a (MO2 gap 11): each step's body and buttons are keyed by the step and fade
     in with .km-swap (200 ms; a plain fade under reduced motion) instead of
     popping. Presentation only. The two sit side by side on the page, so their keys differ:
     with one key for both, React left the number step on screen above the code step. */
  const swap = `${styles.content} km-swap`;
  const swapFoot = `${styles.foot} km-swap`;
  let content = null;
  let foot = null;
  if (step === 'phone') {
    content = (
      <div key={step} className={swap}>
        {intro(
          onWhatsapp ? (title || TITLE_WHATSAPP) : TITLE_SMS,
          onWhatsapp ? 'We’ll send a code on WhatsApp.' : 'We’ll send you a text with a verification code.',
        )}
        {phoneRow}
        {err ? <Problem>{err}</Problem> : null}
      </div>
    );
    foot = (
      <div key={`foot-${step}`} className={swapFoot}>
        <Button size="lg" fullWidth isDisabled={!phoneOk} loading={busy} onPress={() => send()}>Continue</Button>
        <Button kind="ghost" fullWidth onPress={tryAnother}>
          {onWhatsapp || onEmailMode ? 'Try another way' : 'Use WhatsApp instead'}
        </Button>
      </div>
    );
  } else if (step === 'code') {
    content = (
      <div key={step} className={swap}>
        {intro('Enter verification code', (
          <>We’ve sent a {len}-digit code to <b className={styles.to}>{full}</b> <span className={styles.via}>via {onWhatsapp ? 'WhatsApp' : 'SMS'}.</span></>
        ))}
        <OtpField
          label="Verification code"
          hideLabel
          length={len}
          value={code}
          onChange={(c) => { if (!busy) { setErr(''); setWrong(false); setCode(c); } }}
          onComplete={(c) => { if (!busy) verify(c); }}
          isInvalid={wrong}
          errorMessage={wrong ? err : undefined}
          errorLive
          restartOnType={wrong}
          isReadOnly={busy}
          inputRef={firstBox}
          className={styles.otp}
        />
        {err && !wrong ? <Problem>{err}</Problem> : null}
        {note ? <p className={styles.note}>{note}</p> : null}
        {!wrong && !choosing && left > 0 ? (
          <p className={styles.resend}>Resend code in <b>{mmss(left)}</b></p>
        ) : null}
        {!wrong && choosing ? (
          <div className={styles.chooser} data-resend-chooser="">
            <p className={styles.resend} id="lgn-resend-on">Resend the code on</p>
            <div className={styles.chips} role="group" aria-labelledby="lgn-resend-on">
              {/* Chips that act at once: never left selected (a new code goes out). */}
              <Chip id="sms" className={styles.chip} isSelected={false} isDisabled={busy} onChange={() => send('sms')}>SMS</Chip>
              <Chip id="whatsapp" className={styles.chip} isSelected={false} isDisabled={busy} onChange={() => send('whatsapp')}>WhatsApp</Chip>
            </div>
          </div>
        ) : null}
      </div>
    );
    foot = (
      <div key={`foot-${step}`} className={swapFoot}>
        {wrong && !busy ? (
          <Button kind="secondary" size="lg" fullWidth onPress={openChooser}>Resend</Button>
        ) : (
          <Button size="lg" fullWidth isDisabled={!busy && code.length !== len} loading={busy} onPress={() => verify()}>
            Login
          </Button>
        )}
        <Button
          kind="ghost"
          size="sm"
          className={styles.change}
          onPress={() => { setStep('phone'); setErr(''); setWrong(false); setNote(''); setChoosing(false); }}
        >
          Change number
        </Button>
      </div>
    );
  } else {
    content = (
      <div key={step} className={swap}>
        {intro('A little about you')}
        <div ref={aboutBox}>
          <AboutYouForm
            value={about}
            onChange={(v) => { setErr(''); setAbout(v); }}
            contact={verified?.phone ? full : ''}
            form={aboutForm}
          />
        </div>
        {err ? <Problem>{err}</Problem> : null}
      </div>
    );
    foot = (
      <div key={`foot-${step}`} className={swapFoot}>
        {/* D4.2 (B3): looks disabled until complete, but a press shows every error
            and focuses the first; the account is only created when none is left. */}
        <Button
          size="lg" fullWidth softDisabled={!aboutValid(about)} loading={busy}
          onPress={() => { if (aboutForm.check(aboutFieldErrors(about))) createAccount(); }}
        >
          Continue
        </Button>
      </div>
    );
  }

  const mark = step === 'code'
    ? <img className={`${styles.mark} km-swap`} src="/design/login3/otp.svg" alt="" width={48} height={48} style={{ width: 48, height: 48 }} />
    : null;

  if (isPage) {
    return (
      <div className={styles.page} data-login-flow="" data-login-step={step}>
        <div className={styles.pageBar}>
          <IconButton icon="chevron-left" aria-label="Back" className={styles.back} onPress={() => onBack?.()} />
        </div>
        <div className={styles.pageBody}>
          {step === 'phone' ? (
            <Logo className={styles.logo} />
          ) : mark}
          {content}
          {foot}
        </div>
      </div>
    );
  }

  return (
    <Dec12Scope active={live}>
      <Sheet
        isOpen={live}
        onOpenChange={(o) => { if (!o) onClose?.(); }}
        title={sheetName}
        hideTitle
        className={styles.sheet}
        /* D4.1 (B1, B2): the buttons stay pinned under the scrolling fields (above the
           keyboard), and "A little about you" takes the whole space left while the
           keyboard is up; with it down the sheet is as tall as its content. */
        footer={foot}
        footerClassName={styles.sheetFoot}
        fillOverKeyboard={step === 'about'}
      >
        <div className={styles.flow} data-login-flow="" data-login-step={step}>
          {mark}
          {content}
        </div>
      </Sheet>
    </Dec12Scope>
  );
}
