'use client';

/**
 * /service-page/<slug> — the therapist profile, at the same URL koott.in uses.
 *
 * The page is the 12 Dec full page (story 3.2, features/profile). The server page
 * (app/service-page/[slug]/page.js) finds the record, 404s an unknown slug and
 * throws when the backend can't be asked, so this always has a therapist.
 * "Book session" hands off to /book/<name slug>, which BookingFlow matches; a
 * `bookable: false` record offers no booking.
 */

import { therapistSlug } from '@/lib/therapistSlug';
import TherapistProfile from '@/components/features/profile';
import styles from './ServicePageClient.module.css';

export default function ServicePageClient({ therapist, initialDetails, initialDemoIndex }) {
  return (
    <div className={styles.own}>
      <TherapistProfile therapist={therapist} bookHref={`/book/${therapistSlug(therapist)}`}
        initialDetails={initialDetails} initialDemoIndex={initialDemoIndex} />
    </div>
  );
}
