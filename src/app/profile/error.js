'use client';

// Client account (story 13.3): the same Error state as the public site. Each
// account screen wears its frame below this boundary (AccountFrame), so the
// error screen draws its own: the solid header and WhatsApp, no footer (story 2.1).
import { SiteErrorScreen } from '@/components/errors/ErrorScreen';
import { ClientPageShell } from '@/components/site/PageShell/ClientPageShell';

export default function AccountError(props) {
  return (
    <ClientPageShell footer={false}>
      <SiteErrorScreen {...props} />
    </ClientPageShell>
  );
}
