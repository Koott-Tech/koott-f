'use client';

/**
 * Phone verification sheet (Koott 2.0) — Figma "Koott 2.0", section Login (7858:83253).
 * One sheet for signing in (LoginSheet2) and for the booking flow's number check.
 *
 *   phone  WhatsApp first (green "Whatsapp Number" band, 7858:83669); "Try another way"
 *          switches to the SMS variant (7858:83254)   → POST /phone-verification/send
 *   code   six boxes and a resend countdown (7858:84100), spinner in the button while
 *          checking (7858:84488), red boxes + "That code does not match. Retry again."
 *          + Resend on a wrong code (7858:84877)         → POST /phone-verification/verify
 *          Resend after a failed WhatsApp attempt goes by SMS.
 *   about  first time on this number (7858:85266) → AboutYouForm
 *                                                 → POST /phone-verification/create-account
 *
 * A number that already has an account signs straight in (backend afterVerified).
 * A signed-in client (authToken) gets the number attached to their account instead.
 *
 * onDone({ auth?, phone, token, name?, found?, created?, attached? }) when the flow ends.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMotionPresence } from '@/lib/motion';
import { LOGIN2_CSS } from './login2.css';
import AboutYouForm, { EMPTY_ABOUT, aboutProblem, aboutValid } from './AboutYouForm';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';
// SMS has a backend channel now: test mode takes the test code; real mode answers
// 503 SMS_UNAVAILABLE until a provider is wired.
export const SMS_READY = true;
const CODE_LEN = 6; // what a real code is; test modes may send a shorter one
const WRONG_CODE = 'That code does not match. Retry again.';

/** Country picker (flag, ISO code, chevron). */
export const DIAL_COUNTRIES = [
  ['IN', '+91', '🇮🇳'], ['AE', '+971', '🇦🇪'], ['SA', '+966', '🇸🇦'], ['QA', '+974', '🇶🇦'],
  ['KW', '+965', '🇰🇼'], ['OM', '+968', '🇴🇲'], ['BH', '+973', '🇧🇭'], ['US', '+1', '🇺🇸'],
  ['GB', '+44', '🇬🇧'], ['CA', '+1', '🇨🇦'], ['AU', '+61', '🇦🇺'], ['SG', '+65', '🇸🇬'],
  ['MY', '+60', '🇲🇾'], ['NZ', '+64', '🇳🇿'], ['DE', '+49', '🇩🇪'], ['IE', '+353', '🇮🇪'],
];

const I = {
  chevronSm: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M4 6.5 8 10.5 12 6.5" stroke="#6B746F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  india: (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="20" height="6.67" fill="#FF9933" />
      <rect x="1" y="7.67" width="20" height="6.66" fill="#F7F7F7" />
      <rect x="1" y="14.33" width="20" height="6.67" fill="#138808" />
      <circle cx="11" cy="11" r="2.6" stroke="#428BC1" strokeWidth="1" fill="none" />
    </svg>
  ),
  whatsapp: (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="#1B6930" aria-hidden="true">
      <path d="M8 0a8 8 0 0 0-6.9 12L0 16l4.1-1.1A8 8 0 1 0 8 0Zm0 14.5a6.4 6.4 0 0 1-3.3-.9l-.24-.14-2.44.64.65-2.38-.15-.25A6.5 6.5 0 1 1 8 14.5Zm3.6-4.6c-.2-.1-1.17-.57-1.35-.64-.18-.07-.31-.1-.44.1-.13.2-.5.63-.62.76-.11.13-.23.15-.43.05a5.3 5.3 0 0 1-2.63-2.3c-.2-.34.2-.32.57-1.05a.36.36 0 0 0-.02-.34c-.05-.1-.44-1.06-.6-1.45-.16-.38-.32-.33-.44-.33h-.38a.72.72 0 0 0-.52.24 2.18 2.18 0 0 0-.68 1.62 3.8 3.8 0 0 0 .79 2 8.65 8.65 0 0 0 3.31 2.92c1.23.53 1.71.58 2.33.48.37-.05 1.17-.47 1.33-.94.17-.46.17-.86.12-.94-.05-.09-.18-.14-.38-.23Z" />
    </svg>
  ),
  alert: (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="#D74745" strokeWidth="2" />
      <path d="M8 5v3.5M8 11h.01" stroke="#D74745" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ),
};

const digitsOnly = (v, max) => String(v || '').replace(/\D/g, '').slice(0, max);
const spaced = (v, iso) => (iso === 'IN' && v.length > 5 ? `${v.slice(0, 5)} ${v.slice(5)}` : v);
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
const fixMessage = (m) => (/^That code does not match/i.test(m || '') ? WRONG_CODE : m);

export default function PhoneOtpFlow({
  open,
  onClose,
  onDone,
  onEmailMode,           // "Try another way" on the SMS screen; without it, back to WhatsApp
  onCodeVerified,        // analytics hook: the code checked out
  onCodeFailed,          // analytics hook: a wrong or expired code
  title,
  notice,
  authToken,             // signed in: the verified number is attached to this account
  verifyExtras,          // extra fields for /verify (psychologistId, analytics)
  createExtras,          // extra fields for /create-account (psychologistId)
}) {
  const { mounted, closing } = useMotionPresence(Boolean(open));
  const [shown, setShown] = useState(false);
  const [step, setStep] = useState('phone'); // phone | code | about
  const [channel, setChannel] = useState('whatsapp');
  const [country, setCountry] = useState('IN');
  const [phone, setPhone] = useState('');
  const [len, setLen] = useState(CODE_LEN);
  const [digits, setDigits] = useState(Array(CODE_LEN).fill(''));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [left, setLeft] = useState(0);
  const [verified, setVerified] = useState(null); // the /verify answer for a new number
  const [about, setAbout] = useState(EMPTY_ABOUT);
  const boxes = useRef([]);

  const dial = (DIAL_COUNTRIES.find((c) => c[0] === country) || DIAL_COUNTRIES[0])[1];
  const maxLen = country === 'IN' ? 10 : 14;
  const phoneOk = country === 'IN' ? phone.length === 10 : phone.length >= 6;
  const e164 = `${dial}${phone}`;
  const code = digits.join('');

  /* open and close */
  useEffect(() => {
    if (!open) { setShown(false); return undefined; }
    const t = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(t);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    setStep('phone'); setChannel('whatsapp'); setLen(CODE_LEN); setDigits(Array(CODE_LEN).fill(''));
    setErr(''); setNote(''); setBusy(false); setVerified(null); setAbout(EMPTY_ABOUT);
    const esc = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', esc);
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = was; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!left) return undefined;
    const t = setTimeout(() => setLeft((s) => Math.max(s - 1, 0)), 1000);
    return () => clearTimeout(t);
  }, [left]);

  useEffect(() => { if (step === 'code') boxes.current[0]?.focus(); }, [step]);

  const post = useCallback(async (path, body) => {
    const res = await fetch(`${API}/phone-verification/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.success === false) {
      const e = new Error(json.message || 'Something went wrong. Please try again.');
      e.code = json.code; e.retryAfter = json.retryAfter;
      throw e;
    }
    return json.data || {};
  }, [authToken]);

  const send = async (via = channel) => {
    if (!phoneOk || busy) return;
    setBusy(true); setErr(''); setNote('');
    try {
      const d = await post('send', { phone: e164, channel: via });
      setChannel(via);
      // Test modes (PHONE_OTP_DEV_ECHO / _TEST_NUMBERS / _ANY_NUMBER) answer with the code.
      const n = d.devCode ? String(d.devCode).length : CODE_LEN;
      setLen(n); setStep('code'); setDigits(Array(n).fill('')); setLeft(d.resendAfter || 30);
      if (d.devCode) setNote(`Test mode — nothing was sent. Your code is ${d.devCode}.`);
      setTimeout(() => boxes.current[0]?.focus(), 0);
    } catch (e) {
      // No SMS provider in real mode: say so, and the next try goes on WhatsApp again.
      if (e.code === 'SMS_UNAVAILABLE') setChannel('whatsapp');
      setErr(e.message);
      if (e.retryAfter) setLeft(e.retryAfter);
    } finally { setBusy(false); }
  };

  // Resend after a wrong code on WhatsApp goes by SMS (the WhatsApp message may not
  // have arrived); otherwise on the same channel.
  const resend = () => send(err && channel === 'whatsapp' ? 'sms' : channel);

  const verify = async (value = code) => {
    if (value.length !== len || busy) return;
    setBusy(true); setErr('');
    try {
      const d = await post('verify', { phone: e164, code: value, ...(verifyExtras || {}) });
      onCodeVerified?.(d);
      if (d.found && d.auth?.token) { onDone?.({ ...d, auth: d.auth }); return; }
      if (d.attached) { onDone?.(d); return; }
      setVerified(d);
      setStep('about');
    } catch (e) {
      // The wrong code stays on screen in red, as the design draws it; the next
      // digit typed starts a fresh code (see typeDigit).
      setErr(fixMessage(e.message));
      onCodeFailed?.(e);
      boxes.current[0]?.focus();
    } finally { setBusy(false); }
  };

  const createAccount = async () => {
    const problem = aboutProblem(about);
    if (problem) { setErr(problem); return; }
    setBusy(true); setErr('');
    try {
      const d = await post('create-account', {
        phoneToken: verified?.token,
        name: about.name.trim(),
        email: about.email.trim(),
        yearOfBirth: Number(about.year),
        gender: about.gender || undefined,
        ...(createExtras || {}),
      });
      if (d.auth?.token) onDone?.({ ...verified, auth: d.auth, created: d.created, about });
    } catch (e) {
      if (e.code === 'PHONE_NOT_VERIFIED') { setStep('phone'); setVerified(null); }
      setErr(e.code === 'EMAIL_EXISTS'
        ? 'That email already has a Koott account. Please use another address.'
        : e.message);
    } finally { setBusy(false); }
  };

  /* the six boxes */
  const typeDigit = (i, raw) => {
    const only = String(raw || '').replace(/\D/g, '');
    if (!only) { setDigits((d) => d.map((c, n) => (n === i ? '' : c))); return; }
    // After a wrong code the red boxes are cleared by typing again.
    const next = err ? Array(len).fill('') : [...digits];
    const start = err ? 0 : i;
    setErr('');
    only.split('').forEach((ch, n) => { if (start + n < len) next[start + n] = ch; });
    setDigits(next);
    const to = Math.min(start + only.length, len - 1);
    boxes.current[to]?.focus();
    if (next.every(Boolean)) verify(next.join(''));
  };

  const boxKey = (i) => (e) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      e.preventDefault();
      setDigits((d) => d.map((c, n) => (n === i - 1 ? '' : c)));
      boxes.current[i - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && i > 0) boxes.current[i - 1]?.focus();
    if (e.key === 'ArrowRight' && i < len - 1) boxes.current[i + 1]?.focus();
  };

  if (!mounted) return null;

  const onWhatsapp = channel === 'whatsapp';
  const full = `${dial} ${spaced(phone, country)}`;
  const flag = (DIAL_COUNTRIES.find((c) => c[0] === country) || [])[2];

  const phoneRow = (
    <div className="lgn-phone">
      <label className="lgn-cc">
        {country === 'IN' ? I.india : <span className="lgn-flag" aria-hidden="true">{flag}</span>}
        <b>{country}</b>{I.chevronSm}
        <select
          className="appearance-none"
          aria-label={`Country code (${dial})`}
          value={country}
          onChange={(e) => { setErr(''); setCountry(e.target.value); setPhone((p) => p.slice(0, e.target.value === 'IN' ? 10 : 14)); }}
        >
          {DIAL_COUNTRIES.map(([iso, d]) => <option key={iso} value={iso}>{iso} {d}</option>)}
        </select>
      </label>
      <div className="lgn-num">
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          aria-label={`${onWhatsapp ? 'WhatsApp' : 'Mobile'} number (${dial})`}
          placeholder={country === 'IN' ? '98765 43210' : 'Phone number'}
          value={spaced(phone, country)}
          onChange={(e) => { setErr(''); setPhone(digitsOnly(e.target.value, maxLen)); }}
          onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
        />
      </div>
    </div>
  );

  const tryAnother = () => {
    setErr('');
    if (onWhatsapp) setChannel('sms');
    else if (onEmailMode) onEmailMode();
    else setChannel('whatsapp');
  };

  return (
    <div
      className={`lgn${shown && !closing ? ' is-in' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Sign in to Koott'}
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
    >
      <style dangerouslySetInnerHTML={{ __html: LOGIN2_CSS }} />
      <div className="lgn-wrap">
        <button type="button" className="lgn-close" onClick={() => onClose?.()} aria-label="Close">
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12 4 4 12M4 4l8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
        <div className="lgn-sheet">
          <div className="lgn-handle"><span /></div>

          {step === 'code' && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img className="lgn-mark" src="/design/login2/otp.svg" alt="" width={48} height={48} />
          )}

          {step === 'phone' && (
            <>
              <div className="lgn-body">
                <div className="lgn-intro">
                  <h2 className="lgn-title">{title || 'Enter your phone number'}</h2>
                  <p className="lgn-sub">
                    {onWhatsapp
                      ? 'We’ll send you a 6-digit code on WhatsApp.'
                      : 'We’ll send you a text with a verification code.'}
                  </p>
                  {notice && <p className="lgn-note" role="status">{notice}</p>}
                </div>
                {onWhatsapp ? (
                  <div className="lgn-wa">
                    <div className="lgn-wa-tag">{I.whatsapp}<span>Whatsapp Number</span></div>
                    {phoneRow}
                  </div>
                ) : phoneRow}
                {err && <div className="lgn-bad" role="alert">{I.alert}<p>{err}</p></div>}
              </div>
              <div className="lgn-foot">
                <button type="button" className="lgn-go" disabled={!phoneOk || busy} onClick={() => send()}>
                  {busy ? <span className="lgn-spin" aria-label="Sending" /> : 'Get code'}
                </button>
                <button type="button" className="lgn-alt" onClick={tryAnother}>
                  {onWhatsapp || onEmailMode ? 'Try another way' : 'Use WhatsApp instead'}
                </button>
              </div>
            </>
          )}

          {step === 'code' && (
            <>
              <div className="lgn-body">
                <div className="lgn-intro">
                  <h2 className="lgn-title">Enter verification code</h2>
                  <p className="lgn-sub">
                    {len}-digit code sent to <span className="lgn-to">{full}</span>{onWhatsapp ? ' on WhatsApp' : ' by SMS'}
                  </p>
                </div>
                <div className={`lgn-otp${err ? ' is-bad' : ''}`}>
                  {digits.map((d, i) => (
                    <input
                      /* eslint-disable-next-line react/no-array-index-key */
                      key={i}
                      ref={(el) => { boxes.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={i === 0 ? 'one-time-code' : 'off'}
                      aria-label={`Digit ${i + 1}`}
                      aria-invalid={err ? 'true' : undefined}
                      maxLength={len}
                      placeholder=" "
                      value={d}
                      readOnly={busy}
                      onChange={(e) => typeDigit(i, e.target.value)}
                      onKeyDown={boxKey(i)}
                      onFocus={(e) => e.target.select()}
                    />
                  ))}
                </div>
                {err && <div className="lgn-bad" role="alert">{I.alert}<p>{err}</p></div>}
                {note && <p className="lgn-note">{note}</p>}
                {!err && (
                  <div className="lgn-resend">
                    {left > 0
                      ? <>Resend code in <b>{mmss(left)}</b></>
                      : <button type="button" onClick={resend} disabled={busy}>Resend code</button>}
                  </div>
                )}
              </div>
              <div className="lgn-foot">
                <button
                  type="button"
                  className={`lgn-go${err && !busy ? ' is-plain' : ''}`}
                  disabled={!busy && !err && code.length !== len}
                  aria-busy={busy || undefined}
                  onClick={() => { if (busy) return; if (err) resend(); else verify(); }}
                >
                  {busy ? <span className="lgn-spin" aria-label="Checking" />
                    : err ? 'Resend' : 'Login'}
                </button>
                <button
                  type="button"
                  className="lgn-alt"
                  onClick={() => { setStep('phone'); setErr(''); setNote(''); }}
                >
                  Change number
                </button>
              </div>
            </>
          )}

          {step === 'about' && (
            <>
              <div className="lgn-body">
                <div className="lgn-intro"><h2 className="lgn-title">A little about you</h2></div>
                <AboutYouForm
                  idPrefix="lgn"
                  value={about}
                  onChange={(v) => { setErr(''); setAbout(v); }}
                  contact={verified?.phone ? full : ''}
                />
                {err && <div className="lgn-bad" role="alert">{I.alert}<p>{err}</p></div>}
              </div>
              <div className="lgn-foot">
                <button type="button" className="lgn-go" disabled={busy || !aboutValid(about)} onClick={createAccount}>
                  {busy ? <span className="lgn-spin" aria-label="Saving" /> : 'Continue'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
