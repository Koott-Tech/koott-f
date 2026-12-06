/**
 * POST /api/revalidate — drop the cached therapist list so the next visit rebuilds it.
 *
 * Called by koott-b (routes/internal.js) when the database trigger on `psychologists`
 * says a listing changed; see lib/homeTherapists.js. Needs the shared secret in
 * `x-revalidate-secret` (REVALIDATE_SECRET here, FRONTEND_REVALIDATE_SECRET there);
 * without one configured, the hook is off.
 */

import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { THERAPISTS_TAG } from '@/lib/homeTherapists';

export const dynamic = 'force-dynamic';

const same = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function POST(req) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !same(req.headers.get('x-revalidate-secret'), secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  // Next 16 needs a cache-life profile. { expire: 0 } expires the tag at once,
  // as revalidateTag(tag) did on Next 15; 'max' would serve the old list to the
  // next visitor while it refreshes.
  revalidateTag(THERAPISTS_TAG, { expire: 0 });
  revalidatePath('/');
  return NextResponse.json({ ok: true, revalidated: THERAPISTS_TAG });
}
