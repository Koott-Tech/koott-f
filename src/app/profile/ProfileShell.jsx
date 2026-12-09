'use client';

/**
 * The client area's shell.
 *
 * The dashboard prototype ("koott-client-dashboard (2).html") has no sidebar: the
 * site's own header carries the navigation, and everything that used to be in the
 * left menu — Sessions, Messages, Profile, Report, Packages, Receipts, Logout —
 * moved into the account menu behind the avatar (see KoottHeader). So this layout
 * only guards the pages and gets out of the way.
 *
 * ?preview opens the dashboard's state switch, which draws from fixtures rather
 * than anyone's sessions; it is for looking at the design, so it does not ask for
 * a login.
 *
 * The sidebar shell this replaced (legacy-layout.jsx) was removed once the 2.0
 * screens covered it; it is in git history should any of its behaviour be wanted back.
 */

import { Suspense, useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../../contexts/AuthContext';
import { AccountSkeleton } from '@/components/skeletons/Skeletons';
import { previewFromParams } from '@/lib/dashboardPreview';
import { hasOwnPhoneHeader } from '@/lib/ownHeaderPaths';

/**
 * The site header is fixed and reserves no space of its own, hence the 63px.
 * `position: relative` because these pages centre their loading state with
 * `absolute inset-0`, which used to anchor to the old layout's content box.
 * The width matches the dashboard's own 960px column plus its gutters, so the
 * pages beside it do not run the full width of a large screen.
 */
const Shell = ({ children }) => {
  // The sessions page is drawn to Figma's 1180 column (plus gutters), and the account
  // page lays itself out in two columns on a laptop, so both need the wider shell; the
  // rest stay at 1024.
  const path = usePathname() || '';
  const wide = path.startsWith('/profile/sessions') || path === '/profile';
  // No site header on a phone for the 2.0 screens, so no room is kept for it there.
  const own = hasOwnPhoneHeader(path);
  return (
    <div className={own ? 'koott-shell-own' : undefined} style={{ paddingTop: 63, minHeight: 'calc(100vh - 63px)', background: '#fff' }}>
      {own && <style>{'@media (max-width:767px){.koott-shell-own{padding-top:0!important}}'}</style>}
      <div style={{ position: 'relative', maxWidth: wide ? 1228 : 1024, margin: '0 auto', minHeight: 'calc(100vh - 63px)' }}>
        {children}
      </div>
    </div>
  );
};

function ProfileGuard({ children }) {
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

  if (previewing) return <Shell>{children}</Shell>;

  if (authLoading || !user) {
    return <Shell><AccountSkeleton /></Shell>;
  }

  return <Shell>{children}</Shell>;
}

export default function ProfileLayout({ children }) {
  return (
    <Suspense fallback={null}>
      <ProfileGuard>{children}</ProfileGuard>
    </Suspense>
  );
}
