'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { isStaffPath } from '@/lib/pageTransition';
import { startSquircles, stopSquircles } from '@/lib/squircleCorners';

/**
 * Figma's 60% corner smoothing on every rounded corner of the public site and
 * the client pages (D11.7; lib/squircleCorners). Staff portals keep plain
 * round corners. Renders nothing.
 */
export default function SquircleCorners() {
  const pathname = usePathname();
  const staff = isStaffPath(pathname);
  useEffect(() => {
    if (staff) {
      stopSquircles();
      return undefined;
    }
    startSquircles();
    return undefined;
  }, [staff]);
  useEffect(() => () => stopSquircles(), []);
  return null;
}
