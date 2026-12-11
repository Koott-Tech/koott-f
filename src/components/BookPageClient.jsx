'use client';

/**
 * /book/<slug> — the stepped booking journey for one therapist.
 * The steps live in BookingFlow; payment hands off to the existing Razorpay path.
 * (app/book/[slug]/page.js 404s unknown slugs before this renders.)
 */

import { useParams } from 'next/navigation';
import BookingFlow from '@/components/BookingFlow';

export default function BookPageClient() {
  const { slug } = useParams();
  // The site header is fixed and reserves no space of its own. On a phone it
  // stands down here (app/book/layout.js): the flow's own back button and therapist
  // chip are the top bar in Figma "Booking Flow", so no room is kept for it.
  return (
    <div className="bpc-own" style={{ paddingTop: 63 }}>
      <style>{'@media (max-width:767px){.bpc-own{padding-top:0!important}}'}</style>
      <BookingFlow slug={slug} />
    </div>
  );
}
