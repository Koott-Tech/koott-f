'use client';

import { useLayoutEffect } from 'react';
import { usePathname } from 'next/navigation';
import { LEGACY_CLASS, isLegacyPath } from '@/lib/legacyScope';

/**
 * Keeps `legacy` on <html> in step with the route on client-side moves (story
 * 1.1). The first paint is handled before React by the inline script in
 * app/layout.js; this runs in the same commit as the new page, before it
 * paints, so a move between an old page and a reference page never shows one
 * in the other's type. Renders nothing.
 */
export default function LegacyScope() {
  const pathname = usePathname();
  useLayoutEffect(() => {
    document.documentElement.classList.toggle(LEGACY_CLASS, isLegacyPath(pathname));
  }, [pathname]);
  return null;
}
