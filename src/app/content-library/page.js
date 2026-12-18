/**
 * /content-library (D6.4b): the footer's Resources › Content Library. A hub
 * linking Articles (/blog), Videos, Free Assessments, the Support Kit and
 * Events (/event-list), each tile a link only while its page is live, then the
 * band. Figma has no frame for it: the marketing hubs' pieces on the
 * ServicePage template (lib/resources libraryPageOf; words in data/resources).
 */
import { ServicePage } from '@/components/templates/ServicePage';
import { LIBRARY } from '@/data/resources';
import { breadcrumbJsonLd } from '@/lib/experts';
import { buildMetadata, JsonLd, SITE_URL } from '@/lib/seo';
import { libraryPageOf, LIBRARY_PATH, resourceBreadcrumb } from '@/lib/resources';

export const metadata = buildMetadata({ ...LIBRARY.seo, canonical: LIBRARY_PATH });

export default function ContentLibrary() {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(resourceBreadcrumb(LIBRARY.label), `${SITE_URL}${LIBRARY_PATH}`, SITE_URL)} />
      <ServicePage sections={libraryPageOf().sections} />
    </>
  );
}
