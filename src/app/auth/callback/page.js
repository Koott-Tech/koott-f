'use client';

// Google sign-in's return page (stories 10.1, 10.6; AD-11). It answers only a
// fresh OAuth result (`?code` or `#access_token` in this address): never a
// Supabase session the browser already holds. lib/api/auth trades the Supabase
// token once at koott-b's exchange (koott-b sets its session cookie). In popup
// mode with a valid attempt id it announces the result on the same-origin
// sign-in channel (lib/googleSignInChannel) — who signed in and where to go back
// to, never a token — and closes itself; it never reads its opener, so it
// works under any COOP. Without a valid attempt id (or a channel) it takes the
// full-page path. Every return address is a Koott page or "/" (lib/returnUrl).
//
// In a direct build (story 4.1, lib/api/googleSetting) Google itself sends people here with a
// code and a state. lib/googleReturn has taken both out of the address before this page runs;
// mode and attempt are in the state, the page to go back to is in this tab's storage, kept for
// that attempt only (else Home), and koott-b trades the code. Cancel at Google says nothing: the
// popup closes, or the person is back where they were.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi } from '@/lib/api/client';
import { completeGoogleSignIn, hasFreshOAuthResult } from '@/lib/api/auth';
import { GOOGLE_FAILED, completeDirectGoogleSignIn } from '@/lib/api/googleDirect';
import { isGoogleSignInDirect } from '@/lib/api/googleSetting';
import { isClientContactComplete } from '@/lib/contactValidation';
import { callbackRedirect, safeReturnPath } from '@/lib/returnUrl';
import { readState, takeGoogleReturn, takeReturnPage } from '@/lib/googleReturn';
import { announceSignInResult, canHandOff, isAttemptId } from '@/lib/googleSignInChannel';
import { Spinner } from '@/components/primitives/Spinner';
import { StateBlock } from '@/components/composites/StateBlock';
import css from './callback.module.css';

const NO_SESSION = 'No active session found. Please log in again.';
const NOT_CONFIGURED = 'Authentication configuration error. Please try again.';
const FAILED = 'Authentication failed. Please try again.';
/** How long a popup that announced its result waits to be closed before it goes on by itself. */
const POPUP_CLOSE_GRACE_MS = 1000;

export default function AuthCallback() {
  return (
    <Suspense fallback={<AuthCallbackFallback />}>
      <AuthCallbackContent />
    </Suspense>
  );
}

function AuthCallbackFallback() {
  return (
    <div className={css.screen} data-k-skin="dec12">
      <div className={css.waiting}>
        <Spinner size={24} />
        <p className={css.words}>Processing authentication...</p>
      </div>
    </div>
  );
}

function AuthCallbackContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState(null);
  const [showError, setShowError] = useState(false);
  const { login } = useAuth();
  // The exchange runs once per visit, however often AuthContext re-renders (and in strict mode).
  const started = useRef(false);

  const fromAddress = useMemo(() => {
    if (!searchParams) return { returnUrl: null, mode: null, attempt: null };
    let rawReturnUrl = searchParams.get('returnUrl');
    if (rawReturnUrl) {
      try {
        rawReturnUrl = decodeURIComponent(rawReturnUrl);
      } catch (_) {
        // If decoding fails, fall back to original value
      }
    }
    // An attempt id that is missing or malformed is no attempt: the full-page path.
    const rawAttempt = searchParams.get('attempt');
    return { returnUrl: rawReturnUrl, mode: searchParams.get('mode'), attempt: isAttemptId(rawAttempt) ? rawAttempt : null };
  }, [searchParams]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const direct = isGoogleSignInDirect();
    const answer = direct ? takeGoogleReturn() : null;
    const { mode, attempt } = direct ? readState(answer?.state) : fromAddress;
    const returnUrl = direct ? takeReturnPage(attempt) : fromAddress.returnUrl;
    // Read before any Supabase client loads (supabase-js clears the hash once read).
    const fresh = direct ? Boolean(answer?.state && (answer.code || answer.error)) : hasFreshOAuthResult(window.location.href);
    // The popup hand-off needs its attempt id and the channel; else the full-page path.
    const handOff = mode === 'popup' && attempt !== null && canHandOff();

    // Direct: this page leaves the history, so Back does not come here again with nothing to answer.
    const leaveTo = (path) => {
      if (direct) window.location.replace(path);
      else window.location.href = path;
    };

    const fail = (message) => {
      setStatus(message);
      setShowError(true);
      localStorage.setItem('auth_error', message);
      setTimeout(() => {
        leaveTo('/');
      }, 2000);
    };

    // Full page: back to the page they came from — returnUrl, then the address
    // kept before the redirect, then the referrer — on Koott only.
    const goBack = () => {
      let storedUrl = null;
      try {
        storedUrl = sessionStorage.getItem('auth_return_url');
        sessionStorage.removeItem('auth_return_url');
      } catch (_) { /* storage blocked */ }
      leaveTo(callbackRedirect({ returnUrl: direct ? returnUrl || '/' : returnUrl, storedUrl, referrer: document.referrer }));
    };

    // Announce, then close. The page that opened the popup goes on; a popup the
    // browser would not close goes on by itself a second later, as the full page does.
    const announceAndClose = (success, payload, otherwise) => {
      announceSignInResult(attempt, success, payload);
      close(otherwise);
    };
    const close = (otherwise) => {
      window.close();
      setTimeout(() => {
        if (!window.closed) otherwise();
      }, POPUP_CLOSE_GRACE_MS);
    };

    const handleAuthCallback = async () => {
      // No fresh OAuth result: nothing to answer, whatever this browser holds.
      if (!fresh) {
        fail(NO_SESSION);
        return;
      }
      // Cancel at Google: nothing happened, so nothing is said, here or on the channel.
      if (answer?.error === 'access_denied') {
        if (handOff) close(goBack);
        else goBack();
        return;
      }

      try {
        if (answer?.error) throw new Error(GOOGLE_FAILED);
        const result = direct ? await completeDirectGoogleSignIn(answer) : await completeGoogleSignIn();
        if (result.status === 'unconfigured') {
          console.error('Supabase client not available');
          fail(NOT_CONFIGURED);
          return;
        }
        if (result.status !== 'signed-in') {
          fail(NO_SESSION);
          return;
        }

        const { user } = result;
        // Hydrate AuthContext so downstream pages don't need a manual refresh.
        try {
          login(user, { remember: true });
        } catch (e) {
          console.warn('AuthContext login not available during callback, proceeding with redirect');
        }

        if (user?.role === 'client') {
          try {
            const profileResponse = await clientApi.getProfile();
            if (!isClientContactComplete(profileResponse?.data)) {
              sessionStorage.setItem('showQuickContact', 'true');
            }
          } catch (profileError) {
            console.warn('Unable to verify contact details after login:', profileError);
          }
        }

        if (handOff) {
          // The session is koott-b's cookie; the message says who signed in and where to go back, no token.
          const back = direct ? {} : { returnUrl: returnUrl ? safeReturnPath(returnUrl) || '/' : null };
          announceAndClose(true, { user, ...back }, goBack);
          return;
        }

        goBack();
      } catch (error) {
        console.error('Auth callback error:', error);
        if (handOff) {
          announceAndClose(false, { error: error?.message || 'Authentication failed.' }, () => fail(FAILED));
        } else {
          fail(FAILED);
        }
      }
    };

    handleAuthCallback();
  }, [fromAddress, login]);

  // Don't show any UI on success - just redirect silently
  // Only show error UI if there's an actual error
  if (!showError) {
    // No words while processing (story 4.2): the spinner alone, named for screen readers; will redirect on success
    return (
      <div className={css.screen} data-k-skin="dec12">
        <Spinner size={24} label="Processing authentication" />
      </div>
    );
  }

  // Only show UI for errors
  return (
    <div className={css.screen} data-k-skin="dec12">
      <StateBlock
        state="empty"
        className={css.block}
        empty={{
          icon: 'x-close',
          tone: 'error',
          title: 'Authentication Failed',
          text: status || 'An error occurred during authentication.',
          note: 'Redirecting to home page...',
        }}
      />
    </div>
  );
}
