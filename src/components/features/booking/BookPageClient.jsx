'use client';

/**
 * /book/<slug> — the stepped booking journey for one therapist (story 3.3).
 * The steps live in BookingFlow; payment hands off to the existing Razorpay path.
 * (app/book/[slug]/page.js 404s unknown slugs before this renders.) The room kept
 * for the fixed site header from 768 is Booking.module.css's `.page` padding.
 */

import { usePathname } from 'next/navigation';
import BookingFlow from './BookingFlow';

export default function BookPageClient() {
  // The address, not the route's params: changing the therapist on Review writes the new
  // one over it (history.replaceState), and a later Back to this page has the old params.
  const slug = decodeURIComponent(usePathname().split('/')[2] || '');
  return <BookingFlow slug={slug} />;
}
