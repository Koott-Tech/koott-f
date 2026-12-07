import { Suspense } from 'react';
import EventsPage from '@/components/admin/events/EventsPage';

// /admin/events (admin redesign Phase 5). The page lives in
// src/components/admin/events/: EventsPage (paged table, filter panel, saved
// views, the registration drawer ?registration=<id>) and the form drawers
// that replace the old modals; PARITY.md there maps every action of the old
// page. It reads the URL (filters, ?registration=, ?open=), hence Suspense,
// and wraps itself in its own BoardRoot.
export const metadata = { title: 'Events' };

export default function AdminEventsPage() {
  return (
    <Suspense fallback={null}>
      <EventsPage />
    </Suspense>
  );
}
