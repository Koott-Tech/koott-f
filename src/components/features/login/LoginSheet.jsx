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
 *
 * Story 3.4: moved from login2/LoginSheet2; `variant="page"` (+ `onBack`) draws the
 * same flow as the full-page /login (LoginPage).
 */

import { useAuth } from '@/contexts/AuthContext';
import PhoneOtpFlow from './PhoneOtpFlow';

export default function LoginSheet({ open, onClose, onSignedIn, onEmailMode, title, notice, variant, onBack }) {
  const { login } = useAuth();
  return (
    <PhoneOtpFlow
      open={open}
      variant={variant}
      onBack={onBack}
      onClose={onClose}
      onEmailMode={onEmailMode}
      title={title}
      notice={notice}
      onDone={(r) => {
        if (!r?.auth?.user) return;
        login(r.auth.user, { remember: true, method: 'phone' });
        onSignedIn?.(r.auth.user);
      }}
    />
  );
}
