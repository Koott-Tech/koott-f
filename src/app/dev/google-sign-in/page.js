import { notFound } from 'next/navigation';
import { isDevPageOpen } from '../gate';
import GoogleSignInPreview from './GoogleSignInPreview';

export const metadata = {
  title: 'Google sign-in — test page',
  robots: { index: false, follow: false },
};

/**
 * Test page for "Continue with Google" (story 10.1). No live page shows the
 * button today (AuthModal keeps it commented out), so the Google sign-in
 * journey starts here, on the mock backend with Supabase's OAuth step mocked.
 * On a production build it answers 404 unless NEXT_PUBLIC_ENABLE_DEV_PAGES is 'true' (the
 * journeys) or 'google-sign-in' (the beta, where a test person tries it; story 10.2).
 */
export default function GoogleSignInTestPage() {
  if (!isDevPageOpen('google-sign-in')) notFound();
  return <GoogleSignInPreview />;
}
