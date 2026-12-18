import { notFound } from "next/navigation";
import { EventDetail } from "@/components/features/events/EventDetail";
import base from "@/components/templates/ServicePage/ServicePage.module.css";
import { cmsFromWixEvent, mergeWorkshopEventCms } from "@/data/workshopEventPageCms";
import { publicApi } from "@/lib/api/public";
import { decodeSlug } from "@/lib/decodeSlug";
import { eventState } from "@/lib/events/state";
import { toEventView } from "@/lib/events/view";
import { eventJsonLd, JsonLd, SITE_URL } from "@/lib/seo";
import { eventCanonicalPath, eventHref } from "@/lib/wixPaths";

/**
 * The event page row, at koott.in's own /event-details/<slug> with a self
 * canonical (decision U1, story D6.1); the old /events/<slug> answers one 308 here.
 * An event backed up from koott.in (koott-b 0042, story 15.2) carries `event`,
 * the live page's details: it renders through the imported-event shape and
 * gets the live Event JSON-LD. Editor-built pages keep their cms_data.
 * Unknown slug → null (404); backend failing → throws (lib/api/public pages), so
 * nothing broken is cached.
 *
 * Story 6.3 (requirement 7): the page is drawn on the 12 Dec design
 * (EventDetail) from display fields only (lib/events/view): the join link and
 * the raw cms_data never reach the HTML or the browser. The registration card
 * reads the signed-in visitor's registration after it hydrates, so the HTML is
 * the same with and without a session.
 */
async function fetchEventPageRow(slug) {
  const row = await publicApi.pages.eventPage(decodeSlug(slug), { revalidate: 60 });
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
  const own = eventCanonicalPath(row);
  const canonical = /^https?:\/\//.test(own) ? own : `${SITE_URL}${own}`;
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

/** koott-b's curated reviews (real ones only; [] when there are none or the read fails). */
async function curatedReviews() {
  try {
    const json = await publicApi.reviews.list({ revalidate: 3600, timeout: 5000 });
    const rows = json?.data?.reviews;
    return Array.isArray(rows)
      ? rows.filter((r) => r && r.id && r.quote).map((r) => ({
        id: String(r.id),
        quote: String(r.quote),
        initials: typeof r.initials === "string" ? r.initials : "",
        rating: Number.isFinite(Number(r.rating)) ? Number(r.rating) : null,
        concern: r.concern || null,
        sessions: Number.isFinite(Number(r.sessions)) && r.sessions !== null ? Number(r.sessions) : null,
        reviewedOn: typeof r.reviewedOn === "string" ? r.reviewedOn : null,
      }))
      : [];
  } catch {
    return [];
  }
}

export default async function DynamicEventPage(props) {
  const params = await props.params;
  const row = await fetchEventPageRow(params.slug);
  if (!row) {
    notFound();
  }
  const view = toEventView(row);
  const reviews = await curatedReviews();
  const url = `${SITE_URL}${eventHref(row.slug)}`;
  return (
    <>
      {row.event && <JsonLd data={eventJsonLd(row.event, eventHref(row.slug))} />}
      <div className={base.root} data-k-skin="dec12" data-page="event">
        <EventDetail event={view} state={eventState(view)} reviews={reviews} url={url} />
      </div>
    </>
  );
}
