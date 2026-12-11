/**
 * POST /api/revalidate — expire cached server reads by tag (AD-8, story 1.2).
 *
 * Called by koott-b with the shared secret in `x-revalidate-secret`
 * (REVALIDATE_SECRET here, FRONTEND_REVALIDATE_SECRET there); without one
 * configured, the hook is off and every call gets 401.
 *
 *   body { "tags": ["blog", "events"] }   each tag must be in lib/api/tags;
 *                                          one unknown tag refuses the call (400)
 *   no body                                what koott-b's listing trigger sends
 *                                          today (routes/internal.js): expires
 *                                          `therapists` and rebuilds Home
 *
 * `therapists` also rebuilds Home's page, as the hook always did.
 */

import { timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { TAG, isTag } from '@/lib/api/tags';

export const dynamic = 'force-dynamic';

const same = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && timingSafeEqual(x, y);
};

/** The tags a call asks for: null when it sent no list; throws on a malformed body. */
async function requestedTags(req) {
  const text = await req.text().catch(() => '');
  if (!text || !text.trim()) return null;
  const body = JSON.parse(text);
  if (body === null || typeof body !== 'object' || body.tags === undefined) return null;
  if (!Array.isArray(body.tags)) throw new SyntaxError('tags must be a list');
  return body.tags;
}

function expire(tag) {
  // Next 16 needs a cache-life profile. { expire: 0 } expires the tag at once,
  // as revalidateTag(tag) did on Next 15; 'max' would serve the old copy to the
  // next visitor while it refreshes.
  revalidateTag(tag, { expire: 0 });
  if (tag === TAG.therapists) revalidatePath('/');
}

export async function POST(req) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !same(req.headers.get('x-revalidate-secret'), secret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let tags;
  try {
    tags = await requestedTags(req);
  } catch {
    return NextResponse.json({ ok: false, message: 'Send { "tags": [...] } or no body.' }, { status: 400 });
  }

  // No list: the listing trigger's call, unchanged.
  if (tags === null) {
    expire(TAG.therapists);
    return NextResponse.json({ ok: true, revalidated: TAG.therapists });
  }

  const unknown = tags.filter((t) => !isTag(t));
  if (unknown.length || !tags.length) {
    return NextResponse.json(
      { ok: false, message: tags.length ? 'Unknown tag.' : 'No tags.', refused: unknown.map(String) },
      { status: 400 },
    );
  }
  const unique = [...new Set(tags)];
  unique.forEach(expire);
  return NextResponse.json({ ok: true, revalidated: unique });
}
