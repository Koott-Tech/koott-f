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
 *   #reset=<token>  the link of the password email (story 5.10, lib/resetLink): the email
 *                   form at its new-password step, over the page. Someone already signed
 *                   in here, perhaps someone else, is not sent on until it is closed.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthModal from '@/components/features/login/AuthModal';
import { useAuth } from '@/contexts/AuthContext';
import { afterLoginPath } from '@/lib/loginEntry';
import { goBack } from '@/lib/clientJourney';
import { RESET_LINK_EVENT, takeResetToken } from '@/lib/resetLink';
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
  const { user, isLoading, isConfirming, recheckSession } = useAuth();
  const [emailForm, setEmailForm] = useState(false);
  const leaving = useRef(false);
  // The link this page was opened with: { id, token }, in memory only. `atLink` is the same
  // fact for the effect below, which runs before the state has changed.
  const [link, setLink] = useState(null);
  const atLink = useRef(false);
  const links = useRef(0);
  const [form, setForm] = useState(0); // the link the email form was last opened by, 0 for none
  const signedInSince = useRef(false); // with the email form, after the link was opened

  useEffect(() => {
    const open = () => {
      const token = takeResetToken();
      if (token === null) return;
      atLink.current = true;
      signedInSince.current = false;
      links.current += 1;
      setLink({ id: links.current, token });
      setForm(links.current);
      setEmailForm(true);
    };
    open();
    window.addEventListener(RESET_LINK_EVENT, open);
    return () => window.removeEventListener(RESET_LINK_EVENT, open);
  }, []);

  // The token is of no more use. A stored password ended every sign-in of its account, so
  // ask whether the one in this browser is still good: a different person's is.
  const onLinkSpent = (id, wasStored) => {
    setLink((now) => (now?.id === id ? { id, token: '' } : now));
    if (wasStored) recheckSession();
  };

  const closeEmailForm = (opened) => {
    // A second link adds a history entry, which closes the form of the first (lib/sheetHistory).
    if (opened !== links.current) return;
    // Asked (again) before anybody is sent on: koott-b may take a few seconds to know, and
    // a try without an answer may have ended the sign-in too.
    if (atLink.current && !signedInSince.current) recheckSession();
    atLink.current = false;
    setLink(null);
    setEmailForm(false);
  };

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
    if (atLink.current || link || isLoading || isConfirming || !user || leaving.current) return;
    goOn(user.role);
  }, [user, isLoading, isConfirming, goOn, link]);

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
        // A second link starts afresh (key).
        <AuthModal
          key={form}
          open
          startInEmail
          resetLink={link}
          onLinkSpent={onLinkSpent}
          onAuthSuccess={() => { signedInSince.current = true; }}
          onClose={() => closeEmailForm(form)}
        />
      ) : null}
    </div>
  );
}
