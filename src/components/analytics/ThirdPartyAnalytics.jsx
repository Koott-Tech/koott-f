'use client';

/**
 * Google Analytics 4 and Google Ads on the public and client pages. What is loaded,
 * what Google is told and what it never sees is in analytics/google.js; this only
 * says when: on every route change and whenever the cookie choice changes. Both are
 * off unless this build switches them on (analytics/platforms).
 */

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { googlePage, isStaffArea, onConsent } from '@/analytics';

export default function ThirdPartyAnalytics() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || isStaffArea(pathname)) return undefined;
    googlePage();
    return onConsent(() => googlePage());
  }, [pathname]);

  return null;
}
