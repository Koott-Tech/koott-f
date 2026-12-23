'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { isGoogleSignInConfigured, startGoogleSignIn } from '@/lib/api/auth';
import { startDirectGoogleSignIn } from '@/lib/api/googleDirect';
import { isGoogleSignInDirect } from '@/lib/api/googleSetting';
import { loadAuthData } from '@/lib/api/session';
import { safeReturnPath } from '@/lib/returnUrl';
import { forgetReturnPage, keepReturnPage } from '@/lib/googleReturn';
import { canHandOff, newAttemptId, openSignInChannel, readSignInResult } from '@/lib/googleSignInChannel';

/** The page to come back to, as a path on Koott, without what follows a `#`, which can hold a secret. */
const pageToReturnTo = (returnUrl) => (safeReturnPath(returnUrl || window.location.href) || '/').split('#')[0];

// "Continue with Google" (stories 10.1, 10.6; AD-11): opens Supabase's Google
// sign-in in a popup that returns to /auth/callback on this site with a random
// attempt id made here. The callback trades the result at koott-b (which sets
// its session cookie) and announces it on the same-origin sign-in channel
// (lib/googleSignInChannel) — who signed in and where to go back to, never a
// token — then closes itself. This page acts only on its own attempt id; the
// user comes from lib/api/session. When the popup is blocked (or the browser has
// no channel) it goes to Google in this tab and the callback's full-page path
// brings it back.
// In a direct build (story 4.1, lib/api/googleSetting) koott-b gives Google's address
// instead, and mode and attempt travel in the state it signs, not in the callback's address.
// The return page goes to neither: this page knows it (popup), or the tab keeps it
// (full page, lib/googleReturn). All else is the same. `link` (direct only) links Google to the
// account that is signed in.
export default function GoogleSignIn({ onSuccess, onError, returnUrl, link = false }) {
  const { login, isRemembered } = useAuth();
  const router = useRouter();

  const returnUrlRef = useRef(null);
  const channelRef = useRef(null);
  // The latest props and hooks, for a result that arrives after a re-render.
  const latestRef = useRef({});
  // Direct: the press whose answer from koott-b still counts; null once the button is gone.
  const pressRef = useRef(null);

  const resolvedReturnUrl = useMemo(() => {
    if (returnUrl) return returnUrl;
    if (typeof window === 'undefined') return '/';
    return window.location.href;
  }, [returnUrl]);

  useEffect(() => {
    returnUrlRef.current = resolvedReturnUrl;
  }, [resolvedReturnUrl]);

  useEffect(() => {
    latestRef.current = { login, isRemembered, onSuccess, onError, router, returnUrl };
  }, [isRemembered, login, onError, onSuccess, returnUrl, router]);

  // The listener (and channel) closes once its attempt is answered, or here.
  useEffect(() => () => {
    channelRef.current?.close();
    channelRef.current = null;
    pressRef.current = null;
  }, []);

  const stopListening = () => {
    channelRef.current?.close();
    channelRef.current = null;
  };

  const handleResult = ({ success, payload }) => {
    const { login: signIn, isRemembered: remembered, onSuccess: succeeded, onError: failed, router: nav, returnUrl: asked } = latestRef.current;
    if (success) {
      try {
        // koott-b set the session cookie and the callback stored the user; the message only says who signed in.
        const stored = loadAuthData();
        if (stored?.user) {
          signIn(stored.user, { remember: remembered ?? true });
        }
      } catch (error) {
        console.warn('Unable to hydrate AuthContext from popup result:', error);
      }

      succeeded?.();

      // Direct: the message names no page. Stay here, unless the button was given another one.
      const target = isGoogleSignInDirect()
        ? safeReturnPath(asked)
        : safeReturnPath(payload?.returnUrl) || safeReturnPath(returnUrlRef.current) || null;
      const targetHref = target ? new URL(target, window.location.origin).href : null;
      if (targetHref && targetHref !== window.location.href) {
        window.location.href = target;
      } else {
        nav.refresh();
      }
    } else {
      const message = payload?.error || 'Google Sign-In failed.';
      failed?.(new Error(message));
    }
  };

  /** Listen on the sign-in channel for this attempt only; a new press replaces it. */
  const listenFor = (attempt) => {
    stopListening();
    const channel = openSignInChannel();
    if (!channel) return false;
    channel.onmessage = (event) => {
      const result = readSignInResult(event?.data, attempt);
      if (!result) return;
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
      handleResult(result);
    };
    channelRef.current = channel;
    return true;
  };

  /** Direct: Google's address from koott-b, or null when this press no longer counts. */
  const directAddress = async (popupWindow) => {
    const attempt = newAttemptId();
    pressRef.current = attempt;
    forgetReturnPage(); // an earlier press that went to Google and came Back
    const page = pageToReturnTo(returnUrl);
    const mode = popupWindow && listenFor(attempt) ? 'popup' : 'page';
    let url = null;
    let failure = null;
    try {
      url = await startDirectGoogleSignIn({ mode, attempt, link });
    } catch (error) {
      failure = error;
    }
    if (pressRef.current !== attempt) {
      // A later press uses the same popup; with the button gone nobody does.
      if (pressRef.current === null) popupWindow?.close();
      return null;
    }
    // Closed before Google opened: nothing was started, and nothing went wrong.
    if (popupWindow?.closed) {
      stopListening();
      return null;
    }
    if (failure) throw failure;
    if (!popupWindow) keepReturnPage(attempt, page);
    return url;
  };

  const handleGoogleSignIn = async () => {
    if (!isGoogleSignInConfigured()) {
      console.error('❌ Supabase client not available');
      console.error('Check environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY');
      onError?.(new Error('Supabase configuration missing'));
      return;
    }

    let popupWindow = null;
    try {
      // Opened before anything is awaited, so the browser doesn't block it. No
      // channel, no popup: the full-page path.
      const popupFeatures = 'toolbar=no,location=no,status=no,menubar=no,scrollbars=yes,resizable=yes,width=480,height=640';
      if (typeof window !== 'undefined' && canHandOff()) {
        const dualScreenLeft = window.screenLeft !== undefined ? window.screenLeft : window.screenX;
        const dualScreenTop = window.screenTop !== undefined ? window.screenTop : window.screenY;
        const width = window.innerWidth || document.documentElement.clientWidth || screen.width;
        const height = window.innerHeight || document.documentElement.clientHeight || screen.height;

        const popupWidth = 480;
        const popupHeight = 640;
        const left = width / 2 - popupWidth / 2 + dualScreenLeft;
        const top = height / 2 - popupHeight / 2 + dualScreenTop;

        popupWindow = window.open(
          '',
          'koott-google-auth',
          `${popupFeatures},left=${left},top=${top}`
        );
      }

      let url;
      if (isGoogleSignInDirect()) {
        url = await directAddress(popupWindow);
        if (!url) return;
      } else {
        // No sourceOrigin: the callback announces on this origin's channel only.
        const callbackUrl = new URL(`${window.location.origin}/auth/callback`);
        if (popupWindow) {
          const attempt = newAttemptId();
          if (listenFor(attempt)) {
            callbackUrl.searchParams.set('mode', 'popup');
            callbackUrl.searchParams.set('attempt', attempt);
          }
        }
        callbackUrl.searchParams.set('returnUrl', encodeURIComponent(resolvedReturnUrl));

        url = await startGoogleSignIn(callbackUrl.toString());
      }

      if (popupWindow) {
        popupWindow.location.href = url;
        popupWindow.focus();
      } else {
        window.location.href = url;
      }
    } catch (error) {
      console.error('❌ Google Sign-In error:', error?.message);
      stopListening();
      // The popup is still this page's blank window here (it never left for Google).
      if (popupWindow && !popupWindow.closed) {
        popupWindow.close();
      }
      onError?.(error instanceof Error ? error : new Error(String(error)));
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={handleGoogleSignIn}
        className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm bg-white text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
      >
        <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Continue with Google
      </button>
    </div>
  );
}