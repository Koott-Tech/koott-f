import { NextResponse } from 'next/server';
import { fileEndpointUrl, siteOfHost } from '@/lib/api/config';

/**
 * Private files on koott-f's own origin (story 11.2, AD-17, SB-10).
 *
 * Session attachments and payment proofs are links like /api/files/<bucket>/<key>
 * (new uploads) or /api/images/<private bucket>/<key> (stored before 11.2: Next's
 * /api/images rewrite reaches koott-b, which answers 308 to /api/files/…, relative,
 * so the browser comes here). This route sends the browser on to koott-b's
 * GET /api/files/<bucket>/<key> on the API origin, with the session cookie it
 * already holds there: koott-b checks the login and role, logs the opening and
 * answers a 302 to a signed link valid 5 minutes. Nothing here reads the file,
 * builds a storage URL or caches the answer. The API is the one of the address the link
 * was opened on, because the cookie is that address's (story 8.1).
 */
const NO_STORE = { 'Cache-Control': 'private, no-store' };

export async function GET(request, { params }) {
  const { bucket, key } = await params;
  const target = fileEndpointUrl(bucket, key, siteOfHost(request.headers.get('host')));
  if (!target) return NextResponse.json({ success: false, message: 'File not found.' }, { status: 404, headers: NO_STORE });
  return new NextResponse(null, { status: 307, headers: { Location: target, ...NO_STORE } });
}
