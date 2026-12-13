'use client';

/**
 * /book/<slug> — the stepped booking journey for one therapist (story 3.3).
 * The steps live in BookingFlow; payment hands off to the existing Razorpay path.
 * (app/book/[slug]/page.js 404s unknown slugs before this renders.) The room kept
 * for the fixed site header from 768 is Booking.module.css's `.page` padding.
 */

import { useParams } from 'next/navigation';
import BookingFlow from './BookingFlow';

export default function BookPageClient() {
  const { slug } = useParams();
  return <BookingFlow slug={slug} />;
}
