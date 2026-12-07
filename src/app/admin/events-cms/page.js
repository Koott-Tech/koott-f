import { Suspense } from 'react';
import EventPagesPage from '@/components/admin/eventPages/EventPagesPage';

// /admin/events-cms (admin redesign Phase 5). The list lives in
// src/components/admin/eventPages/: EventPagesPage (table, filter panel,
// saved views, the page drawer ?eventPage=<id>); PARITY.md there maps every
// action of the old page. New and Edit go to the full-page create and
// builder routes (events-cms/create, events-cms/[id]/edit), which stay as
// they were. It reads the URL (filters, ?eventPage=, ?open=), hence
// Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Event pages' };

export default function AdminEventPagesPage() {
  return (
    <Suspense fallback={null}>
      <EventPagesPage />
    </Suspense>
  );
}
