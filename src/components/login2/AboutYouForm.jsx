'use client';

/**
 * "A little about you" — Figma "Koott 2.0", Login › First time (7858:85266), plus the
 * two fields an account needs that the frame leaves out: Email, and the verified
 * Contact number (read-only) below it.
 *
 *   Name · Year of birth ("You are N years old", required, 16–120) · Gender · Email · Contact
 *
 * One form for the login sheet's first-time step (PhoneOtpFlow) and the booking flow's
 * "About yourself" step and review sheet. The backend checks the same age range
 * (koott-b utils/bookingAccounts.js resolveAge).
 *
 * value: { name, year, gender, email }   year is a string like "1994" or ''
 */

import { useMemo } from 'react';

export const MIN_AGE = 16;
export const MAX_AGE = 120;
export const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];
export const EMPTY_ABOUT = { name: '', year: '', gender: '', email: '' };

const thisYear = () => new Date().getFullYear();
export const ageFromYear = (year) => (year ? thisYear() - Number(year) : null);
export const yearFromAge = (age) => (Number(age) > 0 ? String(thisYear() - Number(age)) : '');
export const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim());

/** What is still missing, or '' when the form can be sent. */
export function aboutProblem(v) {
  if (String(v?.name || '').trim().length < 2) return 'Please enter your name.';
  const age = ageFromYear(v?.year);
  if (age == null) return 'Please choose your year of birth.';
  if (age < MIN_AGE || age > MAX_AGE) return `You need to be ${MIN_AGE} or older to book.`;
  if (!isEmail(v?.email)) return 'Please enter an email we can send your session details to.';
  return '';
}
export const aboutValid = (v) => !aboutProblem(v);

const Chevron = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M5 7.5 10 12.5 15 7.5" stroke="#6B746F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Lock = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="3" y="7" width="10" height="7" rx="2" stroke="#9CA49F" strokeWidth="1.6" />
    <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="#9CA49F" strokeWidth="1.6" />
  </svg>
);

export default function AboutYouForm({ value, onChange, contact = '', emailLocked = false, idPrefix = 'ayf' }) {
  const v = value || EMPTY_ABOUT;
  const set = (k) => (e) => onChange?.({ ...v, [k]: e.target.value });
  const years = useMemo(() => {
    const y = thisYear();
    return Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => y - MIN_AGE - i);
  }, []);
  const age = ageFromYear(v.year);
  const ageOk = age != null && age >= MIN_AGE && age <= MAX_AGE;

  return (
    <div className="ayf">
      <style dangerouslySetInnerHTML={{ __html: AYF_CSS }} />
      <div className="ayf-field">
        <label htmlFor={`${idPrefix}-name`}>Your name</label>
        <div className="ayf-box">
          <input id={`${idPrefix}-name`} autoComplete="name" placeholder="Ananya" value={v.name} onChange={set('name')} />
        </div>
      </div>
      <div className="ayf-field">
        <label htmlFor={`${idPrefix}-year`}>Year of birth</label>
        <div className="ayf-box">
          <select id={`${idPrefix}-year`} className="appearance-none" value={v.year} onChange={set('year')} required aria-required="true">
            <option value="">Select</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          {ageOk && <em>You are {age} years old</em>}
          <Chevron />
        </div>
        {/* A year saved on an older account can fall outside the list. */}
        {age != null && !ageOk && (
          <p className="ayf-bad" role="alert">You need to be {MIN_AGE} or older to book. Please choose your year of birth.</p>
        )}
      </div>
      <div className="ayf-field">
        <label htmlFor={`${idPrefix}-gender`}>Gender</label>
        <div className="ayf-box">
          <select id={`${idPrefix}-gender`} className="appearance-none" value={v.gender} onChange={set('gender')}>
            <option value="">Select</option>
            {GENDERS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <Chevron />
        </div>
      </div>
      <div className="ayf-field">
        <label htmlFor={`${idPrefix}-email`}>Email</label>
        <div className={`ayf-box${emailLocked ? ' is-fixed' : ''}`}>
          <input
            id={`${idPrefix}-email`}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={v.email}
            readOnly={emailLocked}
            onChange={set('email')}
          />
          {emailLocked && <Lock />}
        </div>
      </div>
      {contact && (
        <div className="ayf-field">
          <label htmlFor={`${idPrefix}-contact`}>Contact number</label>
          <div className="ayf-box is-fixed">
            <input id={`${idPrefix}-contact`} value={contact} readOnly tabIndex={-1} aria-readonly="true" />
            <Lock />
          </div>
        </div>
      )}
    </div>
  );
}

/* Sizes from 7858:85266 at 402: labels 14/18 #6B746F, 56-tall boxes at r12 on the
   #F5F7F6 tile with a #E3E7E5 hairline, 20 between fields. */
/* "appearance-none" on the selects opts out of globals.css's site-wide select look. */
const AYF_CSS = `
.ayf{display:flex;flex-direction:column;gap:20px;width:100%;font-family:'Figtree',ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;}
.ayf *,.ayf *::before,.ayf *::after{box-sizing:border-box;}
.ayf-field{display:flex;flex-direction:column;gap:8px;}
.ayf-field > label{font-size:14px;line-height:18px;font-weight:500;color:#6B746F;}
.ayf-box{
  display:flex;align-items:center;gap:4px;height:56px;padding:0 16px;border-radius:12px;corner-shape:var(--k-corner);
  background:#F5F7F6;border:1px solid #E3E7E5;
  transition:background-color 200ms var(--km-ease-out),box-shadow 200ms var(--km-ease-out);
}
.ayf-box:focus-within{background:#fff;border-color:#CDD3CF;box-shadow:0 0 0 2px #CDD3CF;}
.ayf-box input,.ayf-box select{
  flex:1 1 auto;min-width:0;width:100%;height:100%;font:inherit;font-size:16px;line-height:24px;font-weight:500;color:#1C241F;
  background:none;border:0;outline:0;padding:0;
}
.ayf-box input::placeholder{color:#9CA49F;}
.ayf-box select{appearance:none;-webkit-appearance:none;-moz-appearance:none;cursor:pointer;}
.ayf-box em{flex:none;font-style:normal;font-size:14px;line-height:20px;color:#6B746F;text-align:right;}
.ayf-box svg{flex:none;}
.ayf-box.is-fixed{background:#F5F7F6;}
.ayf-box.is-fixed:focus-within{box-shadow:none;border-color:#E3E7E5;background:#F5F7F6;}
.ayf-box.is-fixed input{color:#6B746F;cursor:default;}
.ayf .ayf-bad:not(#_){margin:0!important;font-size:12px!important;line-height:16px!important;font-weight:500!important;color:#A93534!important;}
`;
