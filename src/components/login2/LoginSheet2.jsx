'use client';

/**
 * Sign-in sheet (Koott 2.0) — Figma "Koott 2.0", section Login (7858:83253).
 *
 * The screens live in PhoneOtpFlow, which the booking flow's number check uses too,
 * so a number verified in one place is the same account in the other:
 *
 *   phone  → WhatsApp first; "Try another way" goes to SMS, then to the email form
 *   code   → the number's account signs straight in
 *   about  → first time on this number: AboutYouForm, then the account is created
 *
 * Email and password have not gone anywhere: "Try another way" on the SMS screen hands
 * back to the old form (onEmailMode), which is how staff sign in.
 */

import { useAuth } from '@/contexts/AuthContext';
import PhoneOtpFlow from './PhoneOtpFlow';

export default function LoginSheet2({ open, onClose, onSignedIn, onEmailMode, title, notice }) {
  const { login } = useAuth();
  return (
    <PhoneOtpFlow
      open={open}
      onClose={onClose}
      onEmailMode={onEmailMode}
      title={title}
      notice={notice}
      onDone={(r) => {
        if (!r?.auth?.token) return;
        login(r.auth.user, r.auth.token, { remember: true, method: 'phone' });
        onSignedIn?.(r.auth.user);
      }}
    />
  );
}
