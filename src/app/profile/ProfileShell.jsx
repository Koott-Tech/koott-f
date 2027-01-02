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
 * Every account screen asks for a login (story 5.2 removed /dashboard's ?preview,
 * the fixtures switch that skipped it).
 *
 * The sidebar shell this replaced (legacy-layout.jsx) was removed once the 2.0
 * screens covered it; it is in git history should any of its behaviour be wanted back.
 */

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { AccountSkeleton } from '@/components/skeletons/Skeletons';

/**
 * The site header is fixed and reserves no space of its own, hence its height as room here (1 px less: the two overlap).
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
  <div className="koott-shell-own" style={{ paddingTop: 'calc(var(--spacing-k-header-height) - 1px)', minHeight: 'calc(100vh - var(--spacing-k-header-height) + 1px)', background: '#fff' }}>
    <style>{'@media (max-width:767px){.koott-shell-own{padding-top:0!important}}'}</style>
    <div style={{ position: 'relative', maxWidth: wide ? 1228 : 1024, margin: '0 auto', minHeight: 'calc(100vh - var(--spacing-k-header-height) + 1px)' }}>
      {children}
    </div>
  </div>
);

function ProfileGuard({ wide, children }) {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (authLoading || user) return;
    // The header opens its sign-in modal when it sees this.
    try { localStorage.setItem('auth_error', 'Please log in to view your profile.'); } catch (_) { /* private mode */ }
    router.replace('/');
  }, [user, router, authLoading]);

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
