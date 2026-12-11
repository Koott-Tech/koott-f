'use client';

/**
 * The client area's shell.
 *
 * The dashboard prototype ("koott-client-dashboard (2).html") has no sidebar: the
 * site's own header carries the navigation, and everything that used to be in the
 * left menu — Sessions, Messages, Profile, Report, Packages, Receipts, Logout —
 * moved into the account menu behind the avatar (SiteHeader). So this shell only
 * guards the pages and gets out of the way. Each account screen wears it inside
 * its site frame through AccountFrame (story 2.1).
 *
 * ?preview opens the dashboard's state switch, which draws from fixtures rather
 * than anyone's sessions; it is for looking at the design, so it does not ask for
 * a login.
 *
 * The sidebar shell this replaced (legacy-layout.jsx) was removed once the 2.0
 * screens covered it; it is in git history should any of its behaviour be wanted back.
 */

import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { AccountSkeleton } from '@/components/skeletons/Skeletons';
import { previewFromParams } from '@/lib/dashboardPreview';

/**
 * The site header is fixed and reserves no space of its own, hence the 63px.
 * Below 768 no account screen shows the site header (it draws its own back bar,
 * or PageShell draws a BackBar; see AccountFrame), so no room is kept there.
 * `position: relative` because these pages centre their loading state with
 * `absolute inset-0`, which used to anchor to the old layout's content box.
 * The width matches the dashboard's own 960px column plus its gutters, so the
 * pages beside it do not run the full width of a large screen; `wide` (the
 * sessions pages, drawn to Figma's 1180 column, and the account page, two
 * columns on a laptop) gives the wider shell.
 */
const Shell = ({ wide, children }) => (
  <div className="koott-shell-own" style={{ paddingTop: 63, minHeight: 'calc(100vh - 63px)', background: '#fff' }}>
    <style>{'@media (max-width:767px){.koott-shell-own{padding-top:0!important}}'}</style>
    <div style={{ position: 'relative', maxWidth: wide ? 1228 : 1024, margin: '0 auto', minHeight: 'calc(100vh - 63px)' }}>
      {children}
    </div>
  </div>
);

function ProfileGuard({ wide, children }) {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  // Only a preview that really draws from fixtures skips the login.
  const previewing = previewFromParams(useSearchParams()) !== '';

  useEffect(() => {
    if (previewing || authLoading || user) return;
    // The header opens its sign-in modal when it sees this.
    try { localStorage.setItem('auth_error', 'Please log in to view your profile.'); } catch (_) { /* private mode */ }
    router.replace('/');
  }, [user, router, authLoading, previewing]);

  if (previewing) return <Shell wide={wide}>{children}</Shell>;

  if (authLoading || !user) {
    return <Shell wide={wide}><AccountSkeleton /></Shell>;
  }

  return <Shell wide={wide}>{children}</Shell>;
}

export default function ProfileShell({ wide = false, children }) {
  return (
    <Suspense fallback={null}>
      <ProfileGuard wide={wide}>{children}</ProfileGuard>
    </Suspense>
  );
}
