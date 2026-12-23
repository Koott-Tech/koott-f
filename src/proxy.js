/**
 * The Next server's staff page check (story 10.3, SF-04, AD-12). Next 16's proxy
 * (was middleware), Node runtime; it runs before a route is rendered or a static
 * page is served.
 *
 * It runs for the staff portals (the matcher below; the public pages are left alone but for
 * a therapist's, so none of them becomes dynamic or slower), and for an address with a `%` in it:
 * one that cannot be decoded (/a%, /%FF) is a 400. Next means to answer that itself, but
 * fails while drawing its 400 page, and anyone could cause that 500. For the portals it reads the
 * `koott_session` cookie (lib/api/session) and, when there is one, asks koott-b once
 * who it belongs to (lib/api/staffSession: GET /auth/profile with that cookie only,
 * at API_INTERNAL_URL, else NEXT_PUBLIC_API_URL). The role comes from koott-b, never
 * from the browser's storage. lib/staffGate decides: the page, a redirect (no session
 * → /staff-login?next=…, another role → its own home), or 503 while koott-b can't be
 * asked. A redirect or refusal is sent before any of the page.
 *
 * And for /posthog/* (story 5.1), which next.config.mjs passes on to PostHog: the Referer
 * names the page (a condition page, an assessment) and the cookies sign the visitor in, so
 * both are taken off on the way.
 *
 * And for /book/<slug> and /service-page/<slug> (story 2.4): a therapist hidden from the
 * site is a 404 there for everyone but their own clients, who get the private page under the
 * same address (lib/ownTherapistRoute). A signed-out visitor waits for nothing. An address
 * with a query gets the public page drawn for that request (app/therapist-with-query), so
 * that nobody's query is written into the copy Next keeps for everyone.
 *
 * When a build serves two addresses (story 8.1), the request's own Host says which one was
 * opened: koott-b is asked about the session on that address, and a redirect stays on it. A name
 * that is not in the list is a 404 here too, because this runs before next.config.mjs's rule.
 *
 * koott-b still refuses every staff API to the wrong role (AD-14); this keeps the
 * pages themselves from reaching anyone it would refuse. The CSP stays static in
 * next.config.mjs (AD-13): nothing here sets it.
 */
import { NextResponse } from 'next/server';
import { builtSites, siteOfHost } from '@/lib/api/config';
import { requestSession } from '@/lib/api/session';
import { sessionRole } from '@/lib/api/staffSession';
import { isTherapistPage, therapistPage } from '@/lib/ownTherapistRoute';
import { visitorOf } from '@/lib/relayHeaders';
import { UNAVAILABLE_TEXT, staffGate } from '@/lib/staffGate';
import { staffPortalOf } from '@/lib/staffRoles';
import { UNAVAILABLE_PAGE } from '@/lib/unavailablePage';

const NO_STORE = 'private, no-store';
/** The drawn-per-request twin of a therapist's page, opened by its own name: $1 is the page's one address. */
const WITH_QUERY = /^\/therapist-with-query(\/(?:book|service-page)\/[^/]+)\/?$/;

function decodes(pathname) {
  try { decodeURIComponent(pathname); return true; } catch { return false; }
}

/** A therapist's page (lib/ownTherapistRoute): nothing said with a session in hand may be kept. */
async function answerTherapistPage(request) {
  const { page, slug, show } = await therapistPage(request.nextUrl.pathname, requestSession(request.cookies), visitorOf(request));
  if (show === 'unavailable') {
    return new NextResponse(UNAVAILABLE_PAGE, {
      status: 503,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': NO_STORE, 'Retry-After': '10', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }
  const url = request.nextUrl.clone();
  url.searchParams.delete('_rsc'); // the router's own, not the visitor's
  const folder = show === 'own' ? 'own-therapist' : url.search && 'therapist-with-query';
  if (folder) url.pathname = `/${folder}/${page}/${encodeURIComponent(slug)}`;
  const res = folder ? NextResponse.rewrite(url) : NextResponse.next();
  if (show !== 'public') res.headers.set('Cache-Control', NO_STORE);
  return res;
}

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const host = request.headers.get('host');
  const site = siteOfHost(host);
  // No name at all is Next asking itself for a picture to resize; a staff page still needs one.
  if (builtSites().length && !site && (host || staffPortalOf(pathname))) {
    return new NextResponse('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': NO_STORE } });
  }
  const origin = site?.site ?? request.nextUrl.origin;
  if (!decodes(pathname)) {
    return new NextResponse('Bad Request', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  if (pathname === '/posthog' || pathname.startsWith('/posthog/')) {
    const headers = new Headers(request.headers);
    headers.delete('referer');
    headers.delete('cookie');
    return NextResponse.next({ request: { headers } });
  }
  if (isTherapistPage(pathname)) return answerTherapistPage(request);
  // Not through the rewrite above. Only the path changes: nothing of the address is read as another site's.
  const twin = WITH_QUERY.exec(pathname);
  if (twin) {
    const url = new URL(origin);
    url.pathname = twin[1];
    url.search = search;
    return NextResponse.redirect(url, 308);
  }
  // An open page under a portal prefix (/marketing/login): nothing to check, koott-b not asked.
  if (!staffPortalOf(pathname)) return NextResponse.next();
  const session = requestSession(request.cookies);
  const check = session ? await sessionRole(session, visitorOf(request)) : { status: 'none' };
  const decision = staffGate({ pathname, search, origin, check });

  if (decision.action === 'pass') return NextResponse.next();
  if (decision.action === 'redirect') {
    const res = NextResponse.redirect(new URL(decision.to, site?.site ?? request.url));
    res.headers.set('Cache-Control', NO_STORE);
    return res;
  }
  return new NextResponse(UNAVAILABLE_TEXT, {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': NO_STORE, 'Retry-After': '10' },
  });
}

// The staff portals (lib/staffRoles PORTAL_ROLES) and their sub-pages, an address with a
// `%` (not Next's own files, which have them in their names), what goes on to PostHog, a therapist's pages, and nothing else. Constants only: Next reads them at build time. /staff-login is not matched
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
    '/posthog/:path*',
    // A therapist's pages (story 2.4).
    '/book/:slug',
    '/service-page/:slug',
    '/therapist-with-query/:page/:slug',
    '/((?!_next/).*%.*)',
  ],
};
