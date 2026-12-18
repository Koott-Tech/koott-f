'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * The form validation pattern (story 1.4; EXPERIENCE › State patterns, UX-21):
 * the primary button stays enabled; a tap shows every inline error under its
 * field and moves focus to the first one (in page order).
 *
 *   const form = useFormErrors();
 *   const submit = (e) => {
 *     e.preventDefault();
 *     if (!form.check({ phone: phone.length === 10 ? null : 'Enter a 10-digit mobile number.' })) return;
 *     ...send
 *   };
 *   <form noValidate onSubmit={submit}>
 *     <PhoneField {...form.field('phone')} value={phone} onChange={(v) => { setPhone(v); form.clear('phone'); }} />
 *     <Button type="submit" size="lg">Continue</Button>
 *   </form>
 *
 * `field(name)` gives `isInvalid`, `errorMessage` and `inputRef` for any of
 * the field parts (Input, TextArea, OtpField, PhoneField, Select). `check`
 * takes { name: message | null } and returns true when there is no message.
 *
 * Checking on blur (D4.2, B3): `show(name, message | null)` when a field is
 * left; `recheck(name, message | null)` on every change, which only updates a
 * field already showing an error (so it clears as soon as it is fixed);
 * `reset()` forgets them all.
 */
export function useFormErrors() {
  const [errors, setErrors] = useState({});
  const [attempt, setAttempt] = useState(0);
  const elements = useRef(new Map());
  const pending = useRef({}); // the errors of the last check, for the focus effect

  const field = useCallback(
    (name) => ({
      isInvalid: Boolean(errors[name]),
      errorMessage: errors[name] || undefined,
      inputRef: (el) => {
        if (el) elements.current.set(name, el);
        else elements.current.delete(name);
      },
    }),
    [errors],
  );

  const check = useCallback((found) => {
    const next = Object.fromEntries(Object.entries(found).filter(([, message]) => Boolean(message)));
    pending.current = next;
    setErrors(next);
    setAttempt((n) => n + 1);
    return Object.keys(next).length === 0;
  }, []);

  /** D4.2 (B3): a field was left: show its message, or clear it (null). */
  const show = useCallback((name, message) => {
    setErrors((current) => {
      if (message) return current[name] === message ? current : { ...current, [name]: message };
      if (!current[name]) return current;
      const { [name]: _gone, ...rest } = current;
      return rest;
    });
  }, []);

  /** D4.2 (B3): while typing, re-check only a field that already shows an error,
      so the error goes as soon as the value is fixed (and never appears mid-typing). */
  const recheck = useCallback((name, message) => {
    setErrors((current) => {
      if (!current[name]) return current;
      if (message) return current[name] === message ? current : { ...current, [name]: message };
      const { [name]: _gone, ...rest } = current;
      return rest;
    });
  }, []);

  /** Forget every error (a form that starts again). */
  const reset = useCallback(() => {
    pending.current = {};
    setErrors((current) => (Object.keys(current).length ? {} : current));
  }, []);

  const clear = useCallback((name) => {
    setErrors((current) => {
      if (!current[name]) return current;
      const { [name]: _gone, ...rest } = current;
      return rest;
    });
  }, []);

  // After a failed check renders the errors, focus the first invalid field.
  useEffect(() => {
    if (!attempt) return;
    const invalid = [...elements.current.entries()]
      .filter(([name, el]) => pending.current[name] && el?.isConnected)
      .map(([, el]) => el)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    invalid[0]?.focus();
  }, [attempt]); // only on a new attempt, not when an error clears while typing

  return { errors, field, check, clear, show, recheck, reset };
}
