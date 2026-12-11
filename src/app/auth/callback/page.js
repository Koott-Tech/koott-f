'use client';

// Google sign-in's return page (story 10.1, AD-11). It answers only a fresh
// OAuth result (`?code` or `#access_token` in this address): never a Supabase
// session the browser already holds. lib/api/auth trades the Supabase token
// once at koott-b's exchange and stores koott-b's session; a popup then tells
// the page that opened it — on this origin only — who signed in and where to
// go back to, never a token. Every return address is a Koott page or "/"
// (lib/returnUrl).

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { clientApi } from '@/lib/api/client';
import { completeGoogleSignIn, hasFreshOAuthResult } from '@/lib/api/auth';
import { isClientContactComplete } from '@/lib/contactValidation';
import { callbackRedirect, safeReturnPath } from '@/lib/returnUrl';

const RESULT_TYPE = 'supabase:auth-result';
const NO_SESSION = 'No active session found. Please log in again.';
const NOT_CONFIGURED = 'Authentication configuration error. Please try again.';
const FAILED = 'Authentication failed. Please try again.';

/** Tell the page that opened this popup (same origin only — never sourceOrigin or '*'). */
function postToOpener(message) {
  const origin = window.location.origin;
  try {
    window.opener?.postMessage(message, origin);
    if (window.parent && window.parent !== window) window.parent.postMessage(message, origin);
  } catch (postMessageError) {
    console.warn('Failed to post auth message to opener:', postMessageError);
  }
}

export default function AuthCallback() {
  return (
    <Suspense fallback={<AuthCallbackFallback />}>
      <AuthCallbackContent />
    </Suspense>
  );
}

function AuthCallbackFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-600 mx-auto"></div>
        <p className="mt-4 text-gray-600">Processing authentication...</p>
      </div>
    </div>
  );
}

function AuthCallbackContent() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState(null);
  const [showError, setShowError] = useState(false);
  const { login } = useAuth();
  // The exchange runs once per visit, however often AuthContext re-renders.
  const started = useRef(false);

  const { returnUrl, mode } = useMemo(() => {
    if (!searchParams) return { returnUrl: null, mode: null };
    let rawReturnUrl = searchParams.get('returnUrl');
    if (rawReturnUrl) {
      try {
        rawReturnUrl = decodeURIComponent(rawReturnUrl);
      } catch (_) {
        // If decoding fails, fall back to original value
      }
    }
    return { returnUrl: rawReturnUrl, mode: searchParams.get('mode') };
  }, [searchParams]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    // Read before any Supabase client loads (supabase-js clears the hash once read).
    const fresh = hasFreshOAuthResult(window.location.href);
    const isPopupMode = mode === 'popup';

    const fail = (message) => {
      setStatus(message);
      setShowError(true);
      localStorage.setItem('auth_error', message);
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    };

    const handleAuthCallback = async () => {
      // No fresh OAuth result: nothing to answer, whatever this browser holds.
      if (!fresh) {
        fail(NO_SESSION);
        return;
      }

      try {
        const result = await completeGoogleSignIn();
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

        if (isPopupMode) {
          // The session is koott-b's cookie; the opener reads the user from storage, the message carries no token.
          postToOpener({
            type: RESULT_TYPE,
            success: true,
            payload: { user, returnUrl: returnUrl ? safeReturnPath(returnUrl) || '/' : null },
          });
          // In popup mode, never navigate inside the popup: close it, the opener goes on.
          window.close();
          return;
        }

        // Full page: back to the page they came from — returnUrl, then the
        // address kept before the redirect, then the referrer — on Koott only.
        let storedUrl = null;
        try {
          storedUrl = sessionStorage.getItem('auth_return_url');
          sessionStorage.removeItem('auth_return_url');
        } catch (_) { /* storage blocked */ }
        window.location.href = callbackRedirect({ returnUrl, storedUrl, referrer: document.referrer });
      } catch (error) {
        console.error('Auth callback error:', error);
        const inPopup = isPopupMode && (window.opener || window.parent !== window);
        if (inPopup) {
          postToOpener({ type: RESULT_TYPE, success: false, payload: { error: error?.message || 'Authentication failed.' } });
          window.close();
        } else {
          fail(FAILED);
        }
      }
    };

    handleAuthCallback();
  }, [login, mode, returnUrl]);

  // Don't show any UI on success - just redirect silently
  // Only show error UI if there's an actual error
  if (!showError) {
    return null; // Return nothing while processing, will redirect on success
  }

  // Only show UI for errors
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center px-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 mb-4">
          <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </div>
        <p className="text-lg font-medium text-gray-900 mb-2">Authentication Failed</p>
        <p className="text-gray-600 mb-4">{status || 'An error occurred during authentication.'}</p>
        <p className="text-sm text-gray-500">Redirecting to home page...</p>
      </div>
    </div>
  );
}
