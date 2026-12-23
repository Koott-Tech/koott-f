/**
 * Condition / counselling landing pages at the top level, matching the live
 * site's URLs — koott.in/depression-treatment, /marital-counseling and the rest
 * of the 45 pages listed in the header menu.
 *
 * Next resolves static segments before dynamic ones, so every real folder under
 * app/ (about-us, blog, admin, …) still wins; this only picks up what is left,
 * and calls notFound() when the slug is not one of ours.
 *
 * The copy lives in data/conditions/, a file a page in the folder of its
 * header category — the same pages, exported from counselling_services rather
 * than retyped — so a change to it is a commit rather than a form. Blog posts
 * and careers stay in the CMS: those are written continuously by people who
 * should not need a deploy.
 *
 * Story 7.1: every page is drawn by the one ServicePage template (12 Dec
 * design) from a section list (lib/servicePage/adapters). The page reads the
 * listing's therapists in booking order and the newest posts on the server
 * (lib/servicePageData) and is rebuilt at most once a minute; a read that
 * fails drops its section. Metadata and JSON-LD are unchanged.
 *
 * D6.3 (18 Dec): the condition pages follow the Concern template (10346:7579)
 * with four cards of the therapists whose Concerns match the page; the city
 * pages follow the Location template (Kochi 10348:7507, Dubai 10367:7658, and
 * for the cities without their own layout the marketing Dubai 10459:8025's
 * "Conditions We Treat" and "Meet Our Psychologists"); the other ported pages
 * keep the template's generic body (hero, their sections, closing band).
 */

import { notFound } from 'next/navigation';
import { ServicePage } from '@/components/templates/ServicePage';
import { findConditionPage, CONDITION_SLUGS } from '@/data/conditions';
import { findStaticPage, KOOTT_STATIC_PAGES } from '@/data/koottStaticPages';
import { LOCATION_LAYOUTS } from '@/data/locationLayouts';
import { JsonLd } from '@/lib/seo';
import { getServicePageData } from '@/lib/servicePageData';
import { locationPageOf, servicePageOf, simplePageOf } from '@/lib/servicePage/adapters';

// Built at build time, then rebuilt at most once a minute so the therapists
// and posts stay current. dynamicParams stays false so a slug nobody wrote is
// a 404 rather than a render attempt.
export const revalidate = 60;
export const dynamicParams = false;

export function generateStaticParams() {
  const ported = Object.keys(KOOTT_STATIC_PAGES || {});
  return [...new Set([...CONDITION_SLUGS, ...ported])].map((conditionSlug) => ({ conditionSlug }));
}

const SITE = 'https://www.koott.in';
/** A share picture's full address: the page's own one, else the site's. */
const shareImage = (path) => `${SITE}${path || '/og-image.jpg'}`;

export async function generateMetadata({ params }) {
  const { conditionSlug } = await params;

  // Ported content pages (city landings, /business, /selfhelp …) are a separate
  // set; a condition page wins on a slug clash, as it did when one was a CMS row.
  const stat = findStaticPage(conditionSlug);
  const row = findConditionPage(conditionSlug);
  if (!row && stat) {
    const url = `${SITE}/${conditionSlug}`;
    const title = stat.seo.title || stat.title;
    const description = stat.seo.description ?? stat.intro ?? '';
    const image = shareImage(stat.seo.image);
    return {
      title: { absolute: title },
      description,
      // koott.in's own canonical and noindex, where a page has them (story 8.2).
      alternates: { canonical: stat.seo.canonical ? `${SITE}${stat.seo.canonical}` : url },
      ...(stat.seo.noindex && { robots: 'noindex' }),
      openGraph: {
        title, description, url, type: 'website', siteName: 'Koott',
        images: [{ url: image, width: 1200, height: 630, alt: title }],
      },
      twitter: { card: 'summary_large_image', title, description, images: [image] },
    };
  }
  if (!row) return { title: 'Page not found | Koott' };

  const c = row.content || {};
  const title = row.seo_title || c.seo?.title || c.hero?.title || 'Koott';
  const description = row.seo_description || c.seo?.description || '';
  const image = shareImage(row.og_image || row.cover_image_url);
  const url = `${SITE}/${conditionSlug}`;

  return {
    // The scraped titles already end in "| Koott"; `absolute` stops the root
    // layout's "%s | Koott" template from appending a second brand.
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title, description, url, type: 'website', siteName: 'Koott',
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default async function ConditionPage({ params }) {
  const { conditionSlug } = await params;
  const row = findConditionPage(conditionSlug);

  if (!row?.content) {
    const stat = findStaticPage(conditionSlug);
    if (!stat) notFound();
    const layout = LOCATION_LAYOUTS[conditionSlug];
    // D6.3: every city page draws the location template's therapists; another ported page reads
    // them only where koott.in shows them.
    const data = layout || stat.group === 'LOCATION' || stat.sections.some((s) => s.therapists) ? await getServicePageData({ posts: false }) : {};
    const page = layout ? locationPageOf(stat, layout, data) : simplePageOf(stat, data);
    return <ServicePage sections={page.sections} />;
  }

  const data = row.content;

  // MedicalWebPage + FAQPage: the FAQ answers are real copy, so they are worth
  // exposing as structured data rather than leaving them inside the accordion.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'MedicalWebPage',
        name: data.seo?.title || data.hero?.title,
        description: data.seo?.description,
        url: `${SITE}/${conditionSlug}`,
        publisher: { '@type': 'Organization', name: 'Koott', url: SITE },
      },
      ...(data.faqs?.length
        ? [{
            '@type': 'FAQPage',
            mainEntity: data.faqs.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          }]
        : []),
    ],
  };

  // D6.3: the therapists whose Concerns match the page's concern (the listing's ?concern=).
  const page = servicePageOf(row, await getServicePageData({ concern: conditionSlug }));

  return (
    <>
      <JsonLd data={jsonLd} />
      <ServicePage sections={page.sections} />
    </>
  );
}
