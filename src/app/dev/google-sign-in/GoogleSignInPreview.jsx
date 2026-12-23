'use client';

import { useState } from 'react';
import GoogleSignIn from '@/components/features/login/GoogleSignIn';
import { useAuth } from '@/contexts/AuthContext';
import { isGoogleSignInDirect } from '@/lib/api/googleSetting';

/**
 * The Google button, what it said when it failed, and who is signed in, for the Google
 * sign-in journeys. In a direct build a signed-in person can also link Google to the account
 * (story 4.1; no other page offers it yet).
 */
export default function GoogleSignInPreview() {
  const { user, isLoading } = useAuth();
  const [error, setError] = useState('');
  const button = { onSuccess: () => setError(''), onError: (e) => setError(e.message) };
  return (
    <main style={{ maxWidth: 420, margin: '48px auto', padding: '0 16px' }}>
      <h1>Google sign-in — test page</h1>
      <p role="status">{isLoading ? 'Checking…' : user ? `Signed in as ${user.email}` : 'Not signed in'}</p>
      {error && <p role="alert">{error}</p>}
      <GoogleSignIn {...button} />
      {user && isGoogleSignInDirect() && (
        <section aria-label="Link Google to this account">
          <h2>Link Google to this account</h2>
          <GoogleSignIn link {...button} />
        </section>
      )}
    </main>
  );
}
