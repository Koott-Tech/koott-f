'use client';

// Public site: every top-level segment without its own error.js (story 13.3). The
// site header and footer stay on screen; this replaces only the page.
import { SiteErrorScreen } from '@/components/errors/ErrorScreen';

export default function PublicError(props) {
  return <SiteErrorScreen {...props} />;
}
