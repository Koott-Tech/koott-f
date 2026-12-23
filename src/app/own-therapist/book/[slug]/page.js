/**
 * Booking with a therapist who is hidden from the public site, for that therapist's own
 * signed-in client (story 2.4). Shown under /book/<slug> (src/proxy.js); opened directly it
 * answers the same. Everyone else, and an unknown name, get the 404.
 *
 * Read on every request with the visitor's own cookie and kept nowhere. No loading.js on
 * purpose: it would send a 200 before koott-b has answered.
 */

import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import BookingFlow from '@/components/features/booking/BookingFlow';
import { ownTherapist } from '@/lib/api/ownTherapist';
import { requestSession } from '@/lib/api/session';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

export default async function OwnTherapistBooking({ params, searchParams }) {
  const [{ slug }, query, jar] = await Promise.all([params, searchParams, cookies()]);
  const therapist = await ownTherapist(requestSession(jar), decodeURIComponent(slug));
  if (!therapist) notFound();
  const held = typeof query.package === 'string' ? query.package : null;
  return <BookingFlow slug={slug} ownTherapist={therapist} ownPackage={held} />;
}
