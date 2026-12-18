'use client';

/**
 * The full-page login, /login (story 3.4, requirement 8; design decision L2) —
 * Figma 10280:31284 (phone) and 10280:31541 (code). The same flow as the sheet
 * (PhoneOtpFlow, variant="page") with the 12 Dec look on its root.
 *
 * Who lands here: a direct link to /login[?next=…], and a sign-in link (?login=1)
 * opened as the first Koott page in the tab (lib/loginEntry, the <head> script).
 *
 *   Back            the previous Koott page in this tab, else Home; never leaves Koott
 *   signed in       staff: their dashboard, or `next` when it is theirs (as today);
 *                   anyone else: `next` when it is a Koott page, else Home
 *   already signed in when the page opens: the same, at once
 *   "Try another way" twice (WhatsApp → SMS → …): the email form, AuthModal, as in
 *                   the sheet; it finishes the sign-in its own way, as it does today
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthModal from '@/components/features/login/AuthModal';
import { useAuth } from '@/contexts/AuthContext';
import { afterLoginPath } from '@/lib/loginEntry';
import { goBack } from '@/lib/clientJourney';
import LoginSheet from './LoginSheet';

const NEXT_KEY = 'koott_signin_next';

/** `next` from the address; kept for the email form too, as the header keeps it. */
function readNext() {
  try {
    return new URLSearchParams(window.location.search).get('next') || '';
  } catch {
    return '';
  }
}

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading, isConfirming } = useAuth();
  const [emailForm, setEmailForm] = useState(false);
  const leaving = useRef(false);

  useEffect(() => {
    const next = readNext();
    try {
      if (next) sessionStorage.setItem(NEXT_KEY, next);
      else sessionStorage.removeItem(NEXT_KEY);
    } catch { /* storage blocked */ }
  }, []);

  const goOn = useCallback((role) => {
    const { path } = afterLoginPath({ role, next: readNext(), origin: window.location.origin });
    try { sessionStorage.removeItem(NEXT_KEY); } catch { /* storage blocked */ }
    leaving.current = true;
    window.location.replace(path);
  }, []);

  // Already signed in (or signed in by the email form): go on, as the header does.
  useEffect(() => {
    if (isLoading || isConfirming || !user || leaving.current) return;
    goOn(user.role);
  }, [user, isLoading, isConfirming, goOn]);

  // lib/loginEntry's loginBackTarget rule, through the one Back helper (story 3.12), so
  // the email form's own history entry, if one is left, is stepped off first.
  const onBack = () => goBack(router, '/');

  return (
    <div data-k-skin="dec12" data-login-page="">
      <LoginSheet
        variant="page"
        onBack={onBack}
        onEmailMode={() => setEmailForm(true)}
        onSignedIn={(u) => goOn(u?.role)}
      />
      {emailForm ? (
        <AuthModal open startInEmail onClose={() => setEmailForm(false)} />
      ) : null}
    </div>
  );
}
