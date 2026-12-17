import { Suspense } from 'react';
import CalendarSyncPage from '@/components/admin/calendar/CalendarSyncPage';

// /admin/calendar (admin redesign S3.5): the kit version of Calendar sync,
// in src/components/admin/calendar/ (PARITY.md there). /hr/calendar renders
// this same page (story 9.2). It reads the URL (?q=, ?state=), hence
// Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Calendar sync' };

export default function AdminCalendarPage() {
  return (
    <Suspense fallback={null}>
      <CalendarSyncPage />
    </Suspense>
  );
}
