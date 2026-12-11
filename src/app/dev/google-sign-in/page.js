import GoogleSignInPreview from './GoogleSignInPreview';

export const metadata = {
  title: 'Google sign-in — test page',
  robots: { index: false, follow: false },
};

/**
 * Test page for "Continue with Google" (story 10.1). No live page shows the
 * button today (AuthModal keeps it commented out), so the Google sign-in
 * journey starts here, on the mock backend with Supabase's OAuth step mocked.
 * Like every /dev page it 404s on a production build unless
 * NEXT_PUBLIC_ENABLE_DEV_PAGES=true (the journeys' build only).
 */
export default function GoogleSignInTestPage() {
  return <GoogleSignInPreview />;
}
