'use client';

import GoogleSignIn from '@/components/features/login/GoogleSignIn';
import { useAuth } from '@/contexts/AuthContext';

/** The Google button and who is signed in, for the Google sign-in journey. */
export default function GoogleSignInPreview() {
  const { user, isLoading } = useAuth();
  return (
    <main style={{ maxWidth: 420, margin: '48px auto', padding: '0 16px' }}>
      <h1>Google sign-in — test page</h1>
      <p role="status">{isLoading ? 'Checking…' : user ? `Signed in as ${user.email}` : 'Not signed in'}</p>
      <GoogleSignIn />
    </main>
  );
}
