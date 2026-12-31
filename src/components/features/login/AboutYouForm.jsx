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
 * Story 3.4: built on the shared Input and Select (react-aria). The lock on the
 * read-only fields is this form's own (Input has no trailing icon).
 *
 * value: { name, year, gender, email }   year is a string like "1994" or ''
 * `showEmail={false}` leaves Email out (Booking for, when the account already has one;
 * story 3.3, Q11). Without it the form draws as before.
 * `idPrefix` is kept for callers; react-aria names the fields itself.
 *
 * D4.2 (B3): pass `form` (the caller's useFormErrors()) and each field is checked
 * when it is left, its error under it, re-checked as it is typed in once it shows
 * one. The caller's Continue stays pressable (Button softDisabled) and runs
 * `form.check(aboutFieldErrors(value, { showEmail, emailLocked }))` first: every
 * error shows and the first field gets focus. Field names: name, year, email.
 */

import { useEffect, useMemo, useRef } from 'react';
import { Icon } from '@/components/primitives/Icon';
import clsx from 'clsx';
import { Input } from '@/components/primitives/Input';
import { Select } from '@/components/primitives/Select';
import { fieldStyles } from '@/components/primitives/Field';
import styles from './AboutYouForm.module.css';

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

export const EMAIL_HINT = 'Enter a valid email, like name@example.com';

/** D4.2: one field's message (name | year | email), or null when it is fine. */
export function aboutFieldError(field, v) {
  if (field === 'name') return String(v?.name || '').trim().length < 2 ? 'Please enter your name.' : null;
  if (field === 'year') {
    const age = ageFromYear(v?.year);
    if (age == null) return 'Please choose your year of birth.';
    if (age < MIN_AGE || age > MAX_AGE) return `You need to be ${MIN_AGE} or older to book. Please choose your year of birth.`;
    return null;
  }
  if (field === 'email') return isEmail(v?.email) ? null : EMAIL_HINT;
  return null;
}

/** D4.2: the message of every field the form draws and the visitor can change. */
export function aboutFieldErrors(v, { showEmail = true, emailLocked = false } = {}) {
  const errors = { name: aboutFieldError('name', v), year: aboutFieldError('year', v) };
  if (showEmail && !emailLocked) errors.email = aboutFieldError('email', v);
  return errors;
}

/**
 * Booking asks for the name and the email only (31 Dec design; the year of birth and the
 * gender are optional in koott-b's create-account and create-order). The same checks and
 * words as above, without the two.
 */
export function contactProblem(v) {
  if (aboutFieldError('name', v)) return 'Please enter your name.';
  return isEmail(v?.email) ? '' : 'Please enter an email we can send your session details to.';
}
export const contactValid = (v) => !contactProblem(v);
export const contactFieldErrors = (v, { showEmail = true, emailLocked = false } = {}) => {
  const errors = { name: aboutFieldError('name', v) };
  if (showEmail && !emailLocked) errors.email = aboutFieldError('email', v);
  return errors;
};

const GENDER_ITEMS = GENDERS.map((g) => ({ id: g, label: g }));

/** A read-only field with the lock at its end. */
function Locked({ children }) {
  return (
    <div className={styles.locked}>
      {children}
      <span className={styles.lock} aria-hidden="true"><Icon name="lock-01" size={16} tone="current" /></span>
    </div>
  );
}

export default function AboutYouForm({ value, onChange, contact = '', emailLocked = false, showEmail = true, form }) {
  const v = value || EMPTY_ABOUT;
  const latest = useRef(v);
  useEffect(() => { latest.current = v; });
  const set = (k) => (next) => {
    const nextValue = { ...v, [k]: next == null ? '' : String(next) };
    onChange?.(nextValue);
    form?.recheck(k, aboutFieldError(k, nextValue)); // only once it shows an error
  };
  // Leaving a field shows its error. A Select is "left" when its list closes; the
  // check waits a tick so a choice just made has reached `value`.
  const leave = (k) => () => form?.show(k, aboutFieldError(k, latest.current));
  const leaveList = (k) => (isOpen) => { if (!isOpen && form) setTimeout(leave(k), 0); };
  const bind = (k) => (form ? { ...form.field(k), onBlur: leave(k) } : {});
  const yearErr = form?.errors?.year;
  const years = useMemo(() => {
    const y = thisYear();
    return Array.from({ length: MAX_AGE - MIN_AGE + 1 }, (_, i) => {
      const year = String(y - MIN_AGE - i);
      return { id: year, label: year };
    });
  }, []);
  const age = ageFromYear(v.year);
  const ageOk = age != null && age >= MIN_AGE && age <= MAX_AGE;

  const email = (
    <Input
      label="Email"
      type="email"
      autoComplete="email"
      placeholder="you@example.com"
      value={v.email}
      onChange={set('email')}
      {...(emailLocked ? {} : bind('email'))}
      isReadOnly={emailLocked}
      inputClassName={clsx(styles.box, emailLocked && styles.fixed)}
    />
  );

  return (
    <div className={styles.form} data-about-you="">
      <Input label="Your name" autoComplete="name" placeholder="Ananya" value={v.name} onChange={set('name')} {...bind('name')} inputClassName={styles.box} />
      <div className={styles.year}>
        <Select
          label="Year of birth"
          placeholder="Select"
          items={years}
          selectedKey={ageOk ? v.year : null}
          onSelectionChange={set('year')}
          onOpenChange={leaveList('year')}
          triggerClassName={styles.box}
          isRequired
          inputRef={form ? form.field('year').inputRef : undefined}
          errorMessage={yearErr || undefined}
          isInvalid={Boolean(yearErr) || (age != null && !ageOk)}
          valueText={(item) => (
            <span className={styles.yearValue}>
              <span>{item.label}</span>
              {ageOk ? <em className={styles.age}>You are {age} years old</em> : null}
            </span>
          )}
        />
        {/* A year saved on an older account can fall outside the list. */}
        {age != null && !ageOk && !yearErr && (
          <p className={fieldStyles.error} role="alert">You need to be {MIN_AGE} or older to book. Please choose your year of birth.</p>
        )}
      </div>
      <Select
        label="Gender"
        placeholder="Select"
        items={GENDER_ITEMS}
        selectedKey={v.gender || null}
        onSelectionChange={set('gender')}
        triggerClassName={styles.box}
      />
      {showEmail && (emailLocked ? <Locked>{email}</Locked> : email)}
      {contact && (
        <Locked>
          <Input label="Contact number" value={contact} isReadOnly inputClassName={clsx(styles.box, styles.fixed)} />
        </Locked>
      )}
    </div>
  );
}
