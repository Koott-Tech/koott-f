/**
 * Home — built from the design files "Home_Final.pdf" (laptop) and
 * "Home mobile Updated.pdf" (phone). Its copy is static, in
 * data/koottHomeContent.js; nothing is fetched for it.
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
      {/* Koott 2.0 home (Figma "Home (WIP)"). It carries its own header inside the hero
          (its menu button opens SiteMenu), so its frame has no site header: only the
          footer and the WhatsApp button (story 2.1). The previous home (KoottHome) is
          still in the repository, unused, so the swap is easy to reverse. */}
      <PageShell header="none">
        <Home initial={initial} />
      </PageShell>
    </>
  );
}
