/**
 * /videos (D6.4b): the menu's Blog › Videos and the footer's Resources ›
 * Videos. Every therapist's own videos, as their profile has them (the intro
 * video, profile_videos, video media), in booking order, in a grid that opens
 * the shared StoryViewer; with none, a line and links to YouTube and the
 * therapists (lib/resources videosPageOf; words in data/resources).
 *
 * Read on the server and rebuilt at most every ten minutes: the listing, then
 * each therapist's details (GET /public/psychologists/:id/details, cached,
 * tag `therapists`). A failed read only leaves that therapist's videos out.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { VIDEOS } from '@/data/resources';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { getListingTherapists } from '@/lib/listingTherapists';
import { orderedRowsOf } from '@/lib/services';
import { resourceBreadcrumb, videoGroupsOf, videosPageOf, VIDEOS_PATH } from '@/lib/resources';
import { publicApi } from '@/lib/api/public';

export const revalidate = 600;

export const metadata = buildMetadata({ ...VIDEOS.seo, canonical: VIDEOS_PATH });

async function detailsOf(rows) {
  const out = new Map();
  await Promise.all(rows.map(async (row) => {
    const json = await publicApi.therapists.detailsRead(String(row.id), { revalidate, timeout: 5000 }).catch(() => null);
    const d = json?.data?.psychologist || json?.data || null;
    if (d && typeof d === 'object') out.set(String(row.id), d);
  }));
  return out;
}

export default async function Videos() {
  const listing = await getListingTherapists().catch(() => null);
  const rows = (listing?.list ? orderedRowsOf(listing) : null)?.map((e) => e.row) || [];
  const groups = rows.length ? videoGroupsOf(rows, await detailsOf(rows)) : [];
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(resourceBreadcrumb(VIDEOS.label), `${SITE_URL}${VIDEOS_PATH}`, SITE_URL)} />
      <ServicePage sections={videosPageOf({ groups }).sections} />
    </>
  );
}
