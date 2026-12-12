/**
 * Home — the 12 Dec Figma (story 3.15; features/home/Home). The list, the card
 * order, the Expertise vocabulary and the curated reviews are read on the server
 * (lib/homeTherapists), the same for every visitor.
 *
 * Server component on purpose: `metadata` cannot be exported from a client
 * component. The UI lives in KoottHome, which is a client component because the
 * page has accordions, tabs and carousels, and pulls therapists and posts from
 * the API.
 *
 * The previous build (HomeHero + HomeBody, a port of the live Wix home page) is
 * left in place and unused so the swap is easy to reverse.
 */

import Home from '@/components/features/home/Home';
import { PageShell } from '@/components/site/PageShell';
import { buildMetadata, PAGE_SEO, organizationJsonLd, JsonLd } from '@/lib/seo';
import { getHomeTherapists } from '@/lib/homeTherapists';

// The closing call-to-action card sits this far (px) over the footer (story 3.15, Figma 7858:79928).
const HOME_FOOTER_OVERLAP = 120;

export const metadata = buildMetadata(PAGE_SEO.home);

// Rebuilt in the background at most once a minute (the card order's lifetime); the
// profiles inside stay cached for an hour unless a listing change drops them sooner.
// Every visitor gets the last built page at once — nobody waits on the rebuild.
// Next 15 reads this value at build time, so it must be a literal: keep it equal to
// ORDER_TTL_S in lib/homeTherapists.js.
export const revalidate = 60;

export default async function HomePage() {
  const initial = await getHomeTherapists();
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      {/* Koott 2.0 home (the 12 Dec Figma, story 3.15). It carries its own bar inside the
          hero (its menu button opens SiteMenu), so its frame has no site header: only the
          footer, which reaches up under the closing card, and the WhatsApp button. The
          previous home (KoottHome) is still in the repository, unused. */}
      <PageShell header="none" footerOverlap={HOME_FOOTER_OVERLAP}>
        <Home initial={initial} />
      </PageShell>
    </>
  );
}
