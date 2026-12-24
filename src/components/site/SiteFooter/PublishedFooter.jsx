'use client';

/**
 * The footer staff published, read in the browser: today's footer at once, theirs as soon as
 * it is there (nothing stored, an error or a wrong shape: today's stays). For the 404 page
 * only (src/app/not-found.jsx says why); every other page draws SiteFooter on the server.
 */

import { useEffect, useState } from 'react';
import { loadStoredSiteContent } from '@/lib/siteContent';
import { DEFAULT_CONTENT, footerContent } from './footerContent';
import { SiteFooterView } from './SiteFooterView';

export function PublishedFooter() {
  const [content, setContent] = useState(DEFAULT_CONTENT);
  useEffect(() => {
    let off = false;
    loadStoredSiteContent('site_footer').then((stored) => {
      if (off || !stored) return;
      try { setContent(footerContent(stored)); } catch { /* today's stays */ }
    });
    return () => { off = true; };
  }, []);
  return <SiteFooterView content={content} />;
}

export default PublishedFooter;
