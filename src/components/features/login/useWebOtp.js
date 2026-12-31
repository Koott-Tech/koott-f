'use client';

import { useEffect, useRef } from 'react';

/**
 * WebOTP: Chrome on Android offers the code from a text message ("Allow Chrome to read
 * the message?") and hands it over. Only a browser with `OTPCredential` is asked; others
 * (iPhone) offer the code over the keyboard from autocomplete="one-time-code". It listens
 * while `enabled`, and stops when the step, the number or the page goes.
 */
export function useWebOtp({ enabled, length, onCode }) {
  const latest = useRef(onCode);
  useEffect(() => { latest.current = onCode; });
  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || !('OTPCredential' in window)) return undefined;
    const stop = new AbortController();
    navigator.credentials?.get({ otp: { transport: ['sms'] }, signal: stop.signal })
      .then((otp) => {
        const code = String(otp?.code || '').replace(/\D/g, '');
        if (code.length === length) latest.current?.(code);
      })
      .catch(() => { /* refused, or stopped: the code is typed */ });
    return () => stop.abort();
  }, [enabled, length]);
}

export default useWebOtp;
