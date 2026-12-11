'use client';

/**
 * /service-page/<slug> — the therapist profile, at the same URL koott.in uses.
 *
 * The layout is the Koott 2.0 Figma screen "Profile v3" (7858:80652); the measurements
 * live in profile2/profile2.css.js. (The previous page, a clone of koott.in, is still in
 * the repository as TherapistProfile.jsx.) The server page
 * (app/service-page/[slug]/page.js) finds the record, 404s an unknown slug and
 * throws when the backend can't be asked, so this always has a therapist.
 * "Book a session" hands off to /book/<name slug>, which BookingFlow matches; a
 * `bookable: false` record offers no booking (TherapistProfile2).
 */

import { therapistSlug } from '@/lib/therapistSlug';
import TherapistProfile2 from '@/components/profile2/TherapistProfile2';

export default function ServicePageClient({ therapist }) {
  return (
    // The site header is fixed and reserves no space of its own. On a phone there is
    // no site header here (app/service-page/layout.js), so no room is kept and the
    // tabs stick at 0.
    <div className="spc-own" style={{ paddingTop: 63 }}>
      <style>{'@media (max-width:767px){.spc-own{padding-top:0!important}.spc-own .tpf{--tpf-top:0px}}'}</style>
      <TherapistProfile2
        therapist={therapist}
        bookHref={`/book/${therapistSlug(therapist)}`}
      />
    </div>
  );
}
