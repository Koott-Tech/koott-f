'use client';

import { usePathname } from 'next/navigation';
import { isDashboardPath } from '@/lib/staffRoles';
import WhatsAppWidget from './WhatsAppWidget';

export default function WhatsAppWidgetWrapper() {
  const pathname = usePathname();
  
  // Hide WhatsApp widget on admin, superadmin, finance, and psychologist dashboard pages
  // Keep it on user dashboard pages (profile) and all public pages
  // Also hide it on booking and therapist-profile pages: there it covers the sticky
  // Book / Pay button, and BookingFlow offers its own WhatsApp help.
  const onBookingPage = /^\/(book|service-page)\//.test(pathname || '');
  const shouldHide = isDashboardPath(pathname) || onBookingPage;
  
  if (shouldHide) {
    return null;
  }
  
  return <WhatsAppWidget />;
}

