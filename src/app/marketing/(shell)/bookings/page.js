import BookingsPage from '@/components/admin/marketing/BookingsPage';

// Bookings, sessions, slots and clients by team and therapist (admin redesign
// S7.2). It holds its own Suspense and BoardRoot.
export const metadata = {
  title: 'Bookings & slots',
  robots: { index: false, follow: false },
};

export default function MarketingBookingsRoute() {
  return <BookingsPage />;
}
