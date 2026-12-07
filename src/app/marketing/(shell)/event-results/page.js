import { Suspense } from 'react';
import EventResultsPage from '@/components/admin/eventResults/EventResultsPage';

// /marketing/event-results (admin redesign S7.3): a kit page from
// src/components/admin/eventResults/ (PARITY.md there maps the old page).
// Marketing has it under Content; admins under their Marketing group. It
// reads the URL (the search), hence Suspense.
export const metadata = { title: 'Event results' };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <EventResultsPage />
    </Suspense>
  );
}
