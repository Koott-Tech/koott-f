import { Suspense } from 'react';
import BookingsPage from '@/components/admin/bookings/BookingsPage';
// The Operations layout doesn't load BoardUI's sheet, so this route does. It
// is safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same BookingsPage as /admin/bookings (admin redesign S3.1). It
// reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Bookings' };

export default function OperationsBookingsPage() {
  return (
    <Suspense fallback={null}>
      <BookingsPage />
    </Suspense>
  );
}
