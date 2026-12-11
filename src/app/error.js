'use client';

// Public site: every top-level segment without its own error.js (story 13.3).
// It replaces the segment's layout too, so it wears the site frame itself (story
// 2.1): the solid header, the footer and the WhatsApp button around the screen.
// A client component, so ClientPageShell: today's footer, not the editor's
// content (story 2.2).
import { SiteErrorScreen } from '@/components/errors/ErrorScreen';
import { ClientPageShell } from '@/components/site/PageShell/ClientPageShell';

export default function PublicError(props) {
  return (
    <ClientPageShell>
      <SiteErrorScreen {...props} />
    </ClientPageShell>
  );
}
