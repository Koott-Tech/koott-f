'use client';

import { usePathname } from 'next/navigation';
import { AuthProvider } from '@/contexts/AuthContext';
import { SocketProvider } from '@/contexts/SocketContext';
import { NotificationProvider } from '@/contexts/NotificationContext';
import { memo } from 'react';
import BookingGate from '@/components/features/booking/BookingGate';

const ConditionalProviders = memo(({ children }) => {
  const pathname = usePathname();
  
  // Static pages that don't need heavy providers
  const staticPages = [
    '/',
    '/about-us',
    '/career',
    '/faq'
  ];
  
  const isStaticPage = staticPages.includes(pathname);
  
  if (isStaticPage) {
    // For static pages, only load minimal providers
    return (
      <AuthProvider>
        <BookingGate />
        {children}
      </AuthProvider>
    );
  }
  
  // For dynamic pages (dashboards, login, etc.), load all providers
  return (
    <AuthProvider>
      {/* First child in both trees, so it stays mounted from / to /book/<slug>
          and its sheet can slide away over the booking page. */}
      <BookingGate />
      <SocketProvider>
        <NotificationProvider>
          {children}
        </NotificationProvider>
      </SocketProvider>
    </AuthProvider>
  );
});

ConditionalProviders.displayName = 'ConditionalProviders';

export default ConditionalProviders;
