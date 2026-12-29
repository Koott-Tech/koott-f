/**
 * /service-page/<slug> — therapist profile. The page itself is the client
 * component ServicePageClient. This server wrapper finds the therapist
 * (lib/therapistLookup), answers a real 404 for an unknown one, and puts the
 * page's own title, description, canonical and Person / Service JSON-LD in the
 * HTML (lib/therapistSeo). The record is handed to the client, so the profile
 * (with the name as its one h1) is in the first HTML. An old name-slug link of
 * someone whose profile slug differs (/service-page/irene-cherian) answers one
 * 308 to it.
 *
 * When the backend could not be asked (findTherapistBySlug → undefined), both
 * generateMetadata and the page throw: ISR keeps serving the last good copy of
 * the page and retries on the next request (Next docs, guides/incremental-static-
 * regeneration, "Handling uncaught exceptions"); a page never rendered before
 * answers 500. Nothing broken is cached as the page.
 * Public data only (AD-5): nothing here depends on who is asking.
 *
 * D11.10: the record's details (bio, approaches, reviews, FAQs…) and its place
 * in the demo-media order are read here too, cached like the record, and handed
 * to the profile, so its blocks and tabs are in the first paint instead of
 * popping in (and pushing the page down) once the browser has asked for them.
 * Either one failing just leaves the profile to ask, as before.
 */

import { notFound, permanentRedirect } from 'next/navigation';
import ServicePageClient from '@/components/features/profile/ServicePageClient';
import { findTherapistBySlug, therapistRedirectSlug } from '@/lib/therapistLookup';
import { hasLeft } from '@/lib/therapistSlug';
import { therapistJsonLd, therapistMetadata } from '@/lib/therapistSeo';
import { JsonLd } from '@/lib/seo';
import { publicApi } from '@/lib/api/public';
import { packagesOf } from '@/components/features/profile/profileData';
import { isBookable } from '@/lib/notBookable';
import { DEMO_MEDIA_ON, orderedForDemo } from '@/data/demoProfileMedia';

// Built once per therapist and kept for 5 minutes (it was rebuilt on every visit).
export const revalidate = 300;
export async function generateStaticParams() { return []; }

/**
 * The therapist for `slug`, or null (no one: the caller 404s). Otherwise one
 * 308 to the person's profile slug, or to the list for one who has left, or a
 * thrown error (backend unavailable, so nothing is cached). `search` is the visitor's query, which goes along: only
 * therapist-with-query has one, because the kept page is the same for everyone.
 */
async function therapistOrRedirect(slug, search = '') {
  const therapist = await findTherapistBySlug(slug);
  if (therapist) return therapist;
  const to = await therapistRedirectSlug(slug);
  if (to) permanentRedirect(`/service-page/${to}${search}`);
  if (therapist === null && hasLeft(slug)) permanentRedirect(`/book-malayali-psychologists${search}`);
  if (therapist === null) return null;
  throw new Error(`Therapist data unavailable for /service-page/${slug}`);
}

const EXTRAS_CACHE = { revalidate: 60, timeout: 5000 };

/**
 * What the profile would otherwise fetch after it mounts: `details` (the
 * psychologist record of /details, or undefined), `demoIndex` (the place in
 * orderedForDemo, or undefined) and `packages` (the plans on sale, or undefined).
 * Never throws.
 */
async function profileExtras(therapist) {
  if (!therapist?.id) return {};
  const [det, list, pk] = await Promise.all([
    publicApi.therapists.detailsRead(therapist.id, EXTRAS_CACHE).catch(() => null),
    DEMO_MEDIA_ON ? publicApi.therapists.listBody(EXTRAS_CACHE).catch(() => null) : null,
    isBookable(therapist) ? publicApi.therapists.packagesRead(therapist.id, EXTRAS_CACHE).catch(() => null) : null,
  ]);
  const details = det?.data?.psychologist || undefined;
  const ld = list?.data ?? list?.message ?? list;
  const rows = ld?.psychologists || (Array.isArray(ld) ? ld : null);
  const demoIndex = rows ? orderedForDemo(rows).findIndex((x) => x.id === therapist.id) : undefined;
  return { details, demoIndex, packages: pk ? packagesOf(pk) : undefined };
}

export async function generateMetadata(props) {
  const { slug } = await props.params;
  const therapist = await therapistOrRedirect(slug, props.search);
  if (!therapist) return { title: 'Page not found' };
  return therapistMetadata(slug, therapist);
}

export default async function ServicePage(props) {
  const { slug } = await props.params;
  const therapist = await therapistOrRedirect(slug, props.search);
  if (!therapist) notFound();
  const { details, demoIndex, packages } = await profileExtras(therapist);
  return (
    <>
      <JsonLd data={therapistJsonLd(slug, therapist)} />
      <ServicePageClient therapist={therapist} initialDetails={details} initialDemoIndex={demoIndex} initialPackages={packages} />
    </>
  );
}
