/**
 * The profile of a therapist who is hidden from the public site, for that therapist's own
 * signed-in client (story 2.4). Shown under /service-page/<slug> (src/proxy.js). Everyone
 * else, and an unknown name, get the 404. Read on every request with the visitor's own
 * cookie and kept nowhere; no loading.js, which would send a 200 first.
 */

import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { notFound } from 'next/navigation';
import ServicePageClient from '@/components/features/profile/ServicePageClient';
import { ownTherapist, ownTherapistDetails } from '@/lib/api/ownTherapist';
import { requestSession } from '@/lib/api/session';
import { visitorOf } from '@/lib/relayHeaders';
import { therapistMetadata } from '@/lib/therapistSeo';

export const dynamic = 'force-dynamic';

/** Whom koott-b counts a failed question against. */
const visitor = async () => visitorOf({ headers: await headers() });

/** Once per request (React's cache lives no longer), for the title and the page. */
const readOwn = cache(async (slug) => {
  const therapist = await ownTherapist(requestSession(await cookies()), decodeURIComponent(slug), await visitor());
  // koott-b answered the proxy a moment ago and cannot now: the site's error screen, not a 404.
  if (therapist === undefined) throw new Error('koott-b could not say whose therapist this is');
  return therapist;
});

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const therapist = await readOwn(slug);
  if (!therapist) return { title: 'Page not found' };
  return { ...therapistMetadata(slug, therapist), robots: { index: false, follow: false } };
}

export default async function OwnTherapistProfile({ params }) {
  const { slug } = await params;
  const therapist = await readOwn(slug);
  if (!therapist) notFound();
  const details = await ownTherapistDetails(requestSession(await cookies()), therapist.id, await visitor());
  return <ServicePageClient therapist={therapist} initialDetails={details || undefined} own />;
}
