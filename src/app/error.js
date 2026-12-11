'use client';

// Public site: every top-level segment without its own error.js (story 13.3).
// It replaces the segment's layout too, so it wears the site frame itself (story
// 2.1): the solid header, the footer and the WhatsApp button around the screen.
import { SiteErrorScreen } from '@/components/errors/ErrorScreen';
import { PageShell } from '@/components/site/PageShell';

export default function PublicError(props) {
  return (
    <PageShell>
      <SiteErrorScreen {...props} />
    </PageShell>
  );
}
