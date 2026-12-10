import { notFound } from "next/navigation";
import WorkshopEventPageClient from "@/components/events/WorkshopEventPageClient";
import { cmsFromWixEvent, mergeWorkshopEventCms } from "@/data/workshopEventPageCms";
import { decodeSlug, getContent } from "@/lib/contentApi";
import { eventJsonLd, JsonLd } from "@/lib/seo";

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5001/api";

/**
 * The event page row (koott.in's /event-details/<slug> moves here with one 308).
 * An event backed up from koott.in (koott-b 0042, story 15.2) carries `event`,
 * the live page's details: it renders through the imported-event shape and
 * gets the live Event JSON-LD. Editor-built pages keep their cms_data.
 * Unknown slug → null (404); backend failing → throws (lib/contentApi), so
 * nothing broken is cached.
 */
async function fetchEventPageRow(slug) {
  const row = await getContent(`/event-pages/public/${encodeURIComponent(decodeSlug(slug))}`, {
    base: BACKEND,
    revalidate: 60,
  });
  return row && row.slug ? row : null;
}

/** What the page renders: the Wix event in the imported shape, else the stored CMS tree. */
const cmsOf = (row) => cmsFromWixEvent(row.event) || row.cms_data;

export async function generateMetadata(props) {
  const params = await props.params;
  const row = await fetchEventPageRow(params.slug);
  // Called here (before any HTML streams) so an unknown slug answers a real 404.
  if (!row) notFound();
  const merged = mergeWorkshopEventCms(cmsOf(row));
  const title = row.seo_title || merged.hero?.title?.slice(0, 70) || "Event | Koott";
  const description =
    row.seo_description || merged.hero?.body?.slice(0, 160) || "Koott events and workshops.";
  const canonical =
    row.canonical_url || `https://www.koott.in/events/${row.slug}`;
  const image = merged.eventListCard?.imageUrl || merged.heroImageUrl || undefined;
  return {
    // Stored SEO titles already end in "| Koott"; `absolute` stops the root
    // layout's "%s | Koott" template from adding a second, old brand.
    title: { absolute: title },
    description,
    // Indexable only once the site launches (same flag as app/robots.js).
    robots: (() => {
      const allow = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";
      return {
        index: allow,
        follow: allow,
        googleBot: { index: allow, follow: allow, "max-image-preview": "large" },
      };
    })(),
    openGraph: {
      title,
      description,
      type: "website",
      url: canonical,
      siteName: "Koott",
      ...(image ? { images: [{ url: image, alt: title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
    alternates: { canonical },
  };
}

export default async function DynamicEventPage(props) {
  const params = await props.params;
  const row = await fetchEventPageRow(params.slug);
  if (!row) {
    notFound();
  }
  return (
    <>
      {row.event && <JsonLd data={eventJsonLd(row.event, `/events/${row.slug}`)} />}
      <WorkshopEventPageClient cms={cmsOf(row)} />
    </>
  );
}
