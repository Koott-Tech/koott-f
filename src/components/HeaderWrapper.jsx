'use client';

import { usePathname } from 'next/navigation';
import { isDashboardPath } from '@/lib/staffRoles';
// KoottHeader is the cloned koott.in header. The previous Koott header is kept
// in Header.jsx, unused, so the swap is easy to reverse.
import Header from './KoottHeader';
import { hasOwnPhoneHeader } from '@/lib/ownHeaderPaths';

export default function HeaderWrapper() {
  const pathname = usePathname();
  
  // Hide global site header on admin, superadmin, psychologist, finance dashboards
  // Note: /online-child-psychologist (listing page) should show header, only /psychologist (dashboard) should hide it
  // The home page (Koott 2.0) draws its own header inside the green hero, with its own menu.
  // The home page and the ad landing pages (/lp/…) draw their own header inside
  // the design, so the site header stands down on those. The specialisation
  // pages at the top level keep it.
  const shouldHideCompletely = isDashboardPath(pathname)
    || pathname === '/'
    || (pathname || '').startsWith('/lp/');
  
  if (shouldHideCompletely) return null;
  
  // The client area used to hide this on phones because its own sidebar carried
  // the navigation there. That sidebar is gone (the dashboard prototype has
  // none), so the header is the navigation at every width.
  // The 2.0 account screens draw their own back button on a phone (see ownHeaderPaths).
  if (hasOwnPhoneHeader(pathname)) {
    return (
      <div className="koott-hdr-phone-off">
        <style>{'@media (max-width:767px){.koott-hdr-phone-off{display:none}}'}</style>
        <Header />
      </div>
    );
  }
  return <Header />;
}
