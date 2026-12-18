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
 */

import { notFound, permanentRedirect } from 'next/navigation';
import ServicePageClient from '@/components/features/profile/ServicePageClient';
import { findTherapistBySlug, therapistRedirectSlug } from '@/lib/therapistLookup';
import { therapistJsonLd, therapistMetadata } from '@/lib/therapistSeo';
import { JsonLd } from '@/lib/seo';

// Built once per therapist and kept for 5 minutes (it was rebuilt on every visit).
export const revalidate = 300;
export async function generateStaticParams() { return []; }

/**
 * The therapist for `slug`, or null (no one: the caller 404s). Otherwise one
 * 308 to the person's profile slug, or a thrown error (backend unavailable, so
 * nothing is cached).
 */
async function therapistOrRedirect(slug) {
  const therapist = await findTherapistBySlug(slug);
  if (therapist) return therapist;
  const to = await therapistRedirectSlug(slug);
  if (to) permanentRedirect(`/service-page/${to}`);
  if (therapist === null) return null;
  throw new Error(`Therapist data unavailable for /service-page/${slug}`);
}

export async function generateMetadata(props) {
  const { slug } = await props.params;
  const therapist = await therapistOrRedirect(slug);
  if (!therapist) return { title: 'Page not found' };
  return therapistMetadata(slug, therapist);
}

export default async function ServicePage(props) {
  const { slug } = await props.params;
  const therapist = await therapistOrRedirect(slug);
  if (!therapist) notFound();
  return (
    <>
      <JsonLd data={therapistJsonLd(slug, therapist)} />
      <ServicePageClient therapist={therapist} />
    </>
  );
}
