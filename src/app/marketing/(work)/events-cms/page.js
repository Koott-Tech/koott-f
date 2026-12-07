import { Suspense } from 'react';
import EventPagesPage from '@/components/admin/eventPages/EventPagesPage';
// The Marketing layout doesn't load BoardUI's sheet, so this route does. It is
// safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Event pages list as /admin/events-cms (admin redesign
// Phase 5). Marketing may call every action on it (allowRoles('marketing'));
// New and Edit open /marketing/events-cms/create and /:id/edit.
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Event pages' };

export default function MarketingEventPagesPage() {
  return (
    <Suspense fallback={null}>
      <EventPagesPage />
    </Suspense>
  );
}
