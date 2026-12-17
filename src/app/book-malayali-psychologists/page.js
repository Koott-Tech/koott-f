/**
 * The therapist listing (story 4.1; features/listing/Listing). The list, the
 * admin's "Booking-page order" and the filter vocabularies are read on the
 * server (lib/listingTherapists), the same for every visitor; the filters in
 * the URL are applied in the browser.
 *
 * Server component on purpose: `metadata` cannot be exported from a client
 * component. Title, description and canonical are unchanged (PAGE_SEO.therapists).
 */

import Listing from '@/components/features/listing/Listing';
import { pendingScript } from '@/components/features/listing/listingState';
import { getListingTherapists } from '@/lib/listingTherapists';
import { buildMetadata, PAGE_SEO } from '@/lib/seo';

export const metadata = buildMetadata(PAGE_SEO.therapists);

// Rebuilt in the background at most once a minute (the order's lifetime), as
// Home. Next reads this at build time, so it is a literal: keep it equal to
// ORDER_TTL_S in lib/homeTherapists.js.
export const revalidate = 60;

export default async function Page() {
  const initial = await getListingTherapists();
  return (
    <>
      {/* A filtered URL: skeletons until the browser applies it (never the unfiltered list). */}
      <script dangerouslySetInnerHTML={{ __html: pendingScript() }} />
      <Listing initial={initial} />
    </>
  );
}
