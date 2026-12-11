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

  return { errors, field, check, clear };
}
