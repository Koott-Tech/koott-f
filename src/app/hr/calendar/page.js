import { Suspense } from 'react';
import CalendarSyncPage from '@/components/admin/calendar/CalendarSyncPage';

// Shared with Admin - one page, not a copy (Phase 0 merge U3, story 9.2): the
// same Calendar sync as /admin/calendar (components/admin/calendar/,
// PARITY.md there). It reads the URL (?q=, ?state=), hence Suspense; it wraps
// itself in its own BoardRoot. Its therapist links go to /hr/therapists here.
export const metadata = { title: 'Calendar sync' };

export default function HrCalendarPage() {
  return (
    <Suspense fallback={null}>
      <CalendarSyncPage />
    </Suspense>
  );
}
