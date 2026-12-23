"use client";
import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../../contexts/AuthContext';
import { googleCalendarApi } from '@/lib/api/staff';
import { takeGoogleReturn } from '@/lib/googleReturn';
import styles from './callback.module.css';

function GoogleCalendarCallbackContent() {
  const router = useRouter();
  const { user } = useAuth();
  const signedIn = Boolean(user);
  const [status, setStatus] = useState('processing');
  const [error, setError] = useState(null);

  // Google's answer, out of the address since <head> (lib/googleReturn). Only this page holds it
  // while it waits for the sign-in, and it is sent once.
  const answer = useRef(null);
  const started = useRef(false);

  useEffect(() => {
    answer.current ??= takeGoogleReturn() ?? {};

    const handleCallback = async () => {
      try {
        // The authorization code, and the state koott-b signed into the Google URL
        // (story 10.1): koott-b refuses a missing, altered, expired or someone else's state.
        const { code, state, error: errorParam } = answer.current;

        if (errorParam) {
          setStatus('error');
          setError(`Authorization failed: ${errorParam}`);
          setTimeout(() => router.push('/psychologist/settings'), 3000);
          return;
        }

        if (!code) {
          setStatus('error');
          setError('No authorization code received');
          setTimeout(() => router.push('/psychologist/settings'), 3000);
          return;
        }

        // Send code to backend to exchange for tokens
        const response = await googleCalendarApi.connect({
            code,
            state,
            redirect_uri: `${window.location.origin}/auth/google-calendar/callback`
          });

        const data = await response.json();

        if (response.ok && data.success) {
          setStatus('success');
          setTimeout(() => router.push('/psychologist/settings'), 1000);
        } else {
          setStatus('error');
          setError(data.message || 'Failed to connect Google Calendar');
          setTimeout(() => router.push('/psychologist/settings'), 3000);
        }
      } catch (error) {
        console.error('Error in Google Calendar callback:', error);
        setStatus('error');
        setError('An unexpected error occurred');
        setTimeout(() => router.push('/psychologist/settings'), 3000);
      }
    };

    if (signedIn && !started.current) {
      started.current = true;
      handleCallback();
    }
  }, [signedIn, router]);

  return (
    <div className={`${styles.root} min-h-screen bg-gray-50 flex items-center justify-center px-4`}>
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
        {status === 'processing' && (
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <div role="heading" aria-level={2} className="text-lg font-semibold text-gray-900 mb-2" style={{ fontSize: 18, lineHeight: 1.4 }}>Connecting Google Calendar...</div>
            <p className="text-sm text-gray-600">Please wait while we complete the setup</p>
          </div>
        )}

        {status === 'success' && (
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
              <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div role="heading" aria-level={2} className="text-lg font-semibold text-gray-900 mb-2" style={{ fontSize: 18, lineHeight: 1.4 }}>Successfully Connected!</div>
            <p className="text-sm text-gray-600">Your Google Calendar is now synced with Koott</p>
            <p className="text-xs text-gray-500 mt-2">Redirecting to settings...</p>
          </div>
        )}

        {status === 'error' && (
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
              <svg className="h-6 w-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <div role="heading" aria-level={2} className="text-lg font-semibold text-gray-900 mb-2" style={{ fontSize: 18, lineHeight: 1.4 }}>Connection Failed</div>
            <p className="text-sm text-red-600 mb-4">{error}</p>
            <p className="text-xs text-gray-500">Redirecting to settings...</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GoogleCalendarCallback() {
  return (
    <Suspense fallback={
      <div className={`${styles.root} min-h-screen bg-gray-50 flex items-center justify-center px-4`}>
        <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <div role="heading" aria-level={2} className="text-lg font-semibold text-gray-900 mb-2" style={{ fontSize: 18, lineHeight: 1.4 }}>Loading...</div>
          </div>
        </div>
      </div>
    }>
      <GoogleCalendarCallbackContent />
    </Suspense>
  );
}

