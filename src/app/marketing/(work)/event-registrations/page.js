import { Suspense } from 'react';
import EventsPage from '@/components/admin/events/EventsPage';
// The marketing layout doesn't load BoardUI's sheet, so this route does. It
// is safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Events page as /admin/events (admin redesign Phase 5).
// Marketing may call /admin/event-registrations (allowRoles('marketing',
// 'operations')) and saved views, but not the therapist list
// (/admin/psychologists is admins only), so "Register a therapist" is
// left out here. It reads the URL, hence Suspense; it wraps itself in its
// own BoardRoot.
export const metadata = { title: 'Event registrations' };

export default function MarketingEventRegistrationsPage() {
  return (
    <Suspense fallback={null}>
      <EventsPage registerTherapists={false} />
    </Suspense>
  );
}
