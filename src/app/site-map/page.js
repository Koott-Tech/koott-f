/**
 * /site-map (D6.4b): the footer's "Sitemap" as a page (decisions FT2: "an
 * HTML Sitemap page"). Every public page group as links (lib/resources
 * sitemapGroupsOf: live pages only), and a link to the XML sitemap for search
 * engines. Not at /sitemap: Next reserves that name for app/sitemap.js, the
 * metadata route that serves /sitemap.xml.
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { SITEMAP } from '@/data/resources';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { resourceBreadcrumb, sitemapPageOf, SITEMAP_PATH } from '@/lib/resources';

export const metadata = buildMetadata({ ...SITEMAP.seo, canonical: SITEMAP_PATH });

export default function SiteMapPage() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(resourceBreadcrumb(SITEMAP.label), `${SITE_URL}${SITEMAP_PATH}`, SITE_URL)} />
      <ServicePage sections={sitemapPageOf().sections} />
    </>
  );
}
