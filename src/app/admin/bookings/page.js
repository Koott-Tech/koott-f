import { Suspense } from 'react';
import BookingsPage from '@/components/admin/bookings/BookingsPage';

// /admin/bookings (admin redesign S3.1). The page lives in
// src/components/admin/bookings/: BookingsPage (table, filter panel, saved
// views), BookingDrawer and useBookingActions; PARITY.md there maps every
// action and filter of the old 1,869-line page to its new place. It reads the
// URL (filters, ?booking=, ?open=, ?refund=, ?new=1), hence Suspense, and
// wraps itself in its own BoardRoot.
export const metadata = { title: 'Bookings' };

export default function AdminBookingsPage() {
  return (
    <Suspense fallback={null}>
      <BookingsPage />
    </Suspense>
  );
}
