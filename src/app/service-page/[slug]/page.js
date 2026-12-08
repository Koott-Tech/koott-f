/**
 * /service-page/<slug> — therapist profile. The page itself is the client
 * component ServicePageClient. This server wrapper finds the therapist in the
 * public list, answers a real 404 for an unknown one, and puts the page's own
 * title, description, canonical and Person / Service JSON-LD in the HTML
 * (lib/therapistSeo). The record is handed to the client, so the profile (with
 * the name as its one h1) is in the first HTML rather than painted in after a
 * second fetch. Public data only (AD-5): nothing here depends on who is asking.
 */

import { notFound } from 'next/navigation';
import ServicePageClient from '@/components/ServicePageClient';
import { findTherapistBySlug } from '@/lib/therapistLookup';
import { therapistJsonLd, therapistMetadata } from '@/lib/therapistSeo';
import { JsonLd } from '@/lib/seo';

// Built once per therapist and kept for 5 minutes (it was rebuilt on every visit).
export const revalidate = 300;
export async function generateStaticParams() { return []; }

export async function generateMetadata(props) {
  const { slug } = await props.params;
  const therapist = await findTherapistBySlug(slug);
  // null = no such therapist (the page 404s); undefined = list unavailable.
  if (!therapist) return { title: therapist === null ? 'Page not found' : 'Therapist' };
  return therapistMetadata(slug, therapist);
}

export default async function ServicePage(props) {
  const { slug } = await props.params;
  const therapist = await findTherapistBySlug(slug);
  if (therapist === null) notFound();
  // undefined = list unavailable → render and let the client fetch and show its own message
  return (
    <>
      {therapist && <JsonLd data={therapistJsonLd(slug, therapist)} />}
      <ServicePageClient initialTherapist={therapist || null} />
    </>
  );
}
