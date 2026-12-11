/**
 * The Next server's staff page check (story 10.3, SF-04, AD-12). Next 16's proxy
 * (was middleware), Node runtime; it runs before a route is rendered or a static
 * page is served.
 *
 * It runs only for the staff portals (the matcher below; every public page is left
 * alone, so none of them becomes dynamic or slower). For those it reads the
 * `koott_session` cookie (lib/api/session) and, when there is one, asks koott-b once
 * who it belongs to (lib/api/staffSession: GET /auth/profile with that cookie only,
 * at API_INTERNAL_URL, else NEXT_PUBLIC_API_URL). The role comes from koott-b, never
 * from the browser's storage. lib/staffGate decides: the page, a redirect (no session
 * → /staff-login?next=…, another role → its own home), or 503 while koott-b can't be
 * asked. A redirect or refusal is sent before any of the page.
 *
 * koott-b still refuses every staff API to the wrong role (AD-14); this keeps the
 * pages themselves from reaching anyone it would refuse. The CSP stays static in
 * next.config.mjs (AD-13): nothing here sets it.
 */
import { NextResponse } from 'next/server';
import { requestSession } from '@/lib/api/session';
import { sessionRole } from '@/lib/api/staffSession';
import { UNAVAILABLE_TEXT, staffGate } from '@/lib/staffGate';
import { staffPortalOf } from '@/lib/staffRoles';

const NO_STORE = 'private, no-store';

export async function proxy(request) {
  const { pathname, search, origin } = request.nextUrl;
  // An open page under a portal prefix (/marketing/login): nothing to check, koott-b not asked.
  if (!staffPortalOf(pathname)) return NextResponse.next();
  const session = requestSession(request.cookies);
  const check = session ? await sessionRole(session) : { status: 'none' };
  const decision = staffGate({ pathname, search, origin, check });

  if (decision.action === 'pass') return NextResponse.next();
  if (decision.action === 'redirect') {
    const res = NextResponse.redirect(new URL(decision.to, request.url));
    res.headers.set('Cache-Control', NO_STORE);
    return res;
  }
  return new NextResponse(UNAVAILABLE_TEXT, {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': NO_STORE, 'Retry-After': '10' },
  });
}

// The staff portals (lib/staffRoles PORTAL_ROLES) and their sub-pages, and nothing
// else. Constants only: Next reads them at build time. /staff-login is not matched
// ('/staff/:path*' needs a '/' after "staff"); /marketing/login passes in staffGate.
export const config = {
  matcher: [
    '/admin/:path*',
    '/superadmin/:path*',
    '/finance/:path*',
    '/hr/:path*',
    '/marketing/:path*',
    '/operations/:path*',
    '/psychologist/:path*',
    '/staff/:path*',
    '/tasks/:path*',
  ],
};
