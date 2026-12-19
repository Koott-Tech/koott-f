/**
 * Home — the 12 Dec Figma (story 3.15; features/home/Home). The list, the card
 * order, the Expertise vocabulary and the curated reviews are read on the server
 * (lib/homeTherapists), the same for every visitor.
 *
 * Server component on purpose: `metadata` cannot be exported from a client
 * component. The UI lives in features/home/Home, a client component because the
 * page has accordions, sheets and carousels; this page reads its therapists on
 * the server and hands them over.
 */

import Home from '@/components/features/home/Home';
import { PageShell } from '@/components/site/PageShell';
import { buildMetadata, PAGE_SEO, organizationJsonLd, JsonLd } from '@/lib/seo';
import { getHomeTherapists } from '@/lib/homeTherapists';
import { getHomeSections } from '@/lib/homeSections';
import { HERO_THEME_SCRIPT } from '@/lib/heroSeason';
// The search and chips stick (D2.6): body clips instead of scrolling (data-k-sticky-page).
import '@/styles/sticky-page.css';

// The footer reaches this far (px) up behind the closing card (D2.4, Figma 10699:14007:
// the forest band under the card is 178 tall).
const HOME_FOOTER_OVERLAP = 178;

export const metadata = buildMetadata(PAGE_SEO.home);

// Rebuilt in the background at most once a minute (the card order's lifetime); the
// profiles inside stay cached for an hour unless a listing change drops them sooner.
// Every visitor gets the last built page at once — nobody waits on the rebuild.
// Next 15 reads this value at build time, so it must be a literal: keep it equal to
// ORDER_TTL_S in lib/homeTherapists.js.
export const revalidate = 60;

export default async function HomePage() {
  // The list, and the lower sections' prices and posts (D2.4), read side by side.
  const [initial, sections] = await Promise.all([getHomeTherapists(), getHomeSections()]);
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      {/* The hero's version (sky or Christmas) and its entrance, set on <html>
          before the hero paints (D11.2, lib/heroSeason). */}
      <script dangerouslySetInnerHTML={{ __html: HERO_THEME_SCRIPT }} />
      {/* Koott 2.0 home (the 12 Dec Figma, story 3.15; its top is the 18 Dec frame, D2.1/D2.3).
          It carries its own bar, fixed at the top and tucked away in the list's booking view
          (its menu button opens SiteMenu), so its frame has no site header: only the
          footer, which reaches up under the closing card, and the WhatsApp button. The
          previous home (KoottHome) only draws the Pages editor's preview now (held, H30). */}
      <PageShell header="none" footerOverlap={HOME_FOOTER_OVERLAP}>
        <Home initial={initial} sections={sections} />
      </PageShell>
    </>
  );
}
