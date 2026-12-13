/**
 * /ad-malayalipsychologist — Online therapy v2, the ad landing (story 3.10, W1).
 *
 * Live koott.in serves its ad landing here, and live Home's hero links to it, so
 * the URL must keep answering after the move. The page is the 12 Dec Figma
 * "Online therapy · v2" (10312:9165; features/online-therapy).
 *
 * Metadata is what koott.in serves for this URL (e2e/seo/baseline.json): the
 * title, no description, its own canonical, noindex (an ad page; it stays out of
 * the sitemap, the header, the menu and the footer). koott.in has no JSON-LD here.
 *
 * The server reads only the public API (lib/homeTherapists: the list, the card
 * order, the Expertise vocabulary, the curated reviews) and never the visitor's
 * session, so the HTML is the same for everyone. Rebuilt in the background at
 * most once a minute, like Home (keep equal to ORDER_TTL_S).
 */

import OnlineTherapy from '@/components/features/online-therapy/OnlineTherapy';
import { PageShell } from '@/components/site/PageShell';
import { buildMetadata, PAGE_SEO } from '@/lib/seo';
import { getHomeTherapists } from '@/lib/homeTherapists';

export const metadata = {
  ...buildMetadata(PAGE_SEO.adLanding),
  robots: { index: false, follow: true },
};

export const revalidate = 60;

export default async function AdLandingPage() {
  const initial = await getHomeTherapists();
  return (
    // The page draws its own bar (its menu button opens SiteMenu): the footer and WhatsApp as elsewhere.
    <PageShell header="none">
      <OnlineTherapy initial={initial} />
    </PageShell>
  );
}
