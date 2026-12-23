/**
 * What the portal address answers by itself (story 8.1, lib/sites/routing). The rules of a
 * build that serves two addresses bring a request here; asked for by hand it is a 404, and in
 * a build with one address nothing here answers.
 *
 *   unknown  a name that is not in the list: a plain 404
 *   home     `/`: signed out → /login (its query kept), signed in → the person's own start page,
 *            with the role koott-b reads, as for a staff page (src/proxy.js). While koott-b cannot
 *            be asked it is a 503: /login sends a person it remembers back here, for ever.
 *   moved    a move inside the app to a page of the other address: an empty answer, on which
 *            Next opens the address as a page, and that one is redirected
 *   robots   /robots.txt: nothing that is redirected is blocked, or Google could not follow it,
 *            and no sitemap. The pages themselves say noindex (next.config.mjs).
 */
import { siteOfHost } from '@/lib/api/config';
import { requestSession } from '@/lib/api/session';
import { sessionRole } from '@/lib/api/staffSession';
import { LOGIN_PATH, afterLoginPath } from '@/lib/loginEntry';
import { visitorOf } from '@/lib/relayHeaders';
import { UNAVAILABLE_TEXT } from '@/lib/staffGate';

export const dynamic = 'force-dynamic';

const CLIENT_START = '/profile';

const text = (status, body, headers = {}) => new Response(body, {
  status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'private, no-store', ...headers },
});

async function home(request, site) {
  const { search, searchParams } = request.nextUrl;
  const session = requestSession(request.cookies);
  const check = session ? await sessionRole(session, visitorOf(request)) : { status: 'none' };
  if (check.status === 'unknown') return text(503, UNAVAILABLE_TEXT, { 'Retry-After': '10' });
  let to = `${LOGIN_PATH}${search}`;
  if (check.status === 'signed-in') {
    const { path } = afterLoginPath({ role: check.role, next: searchParams.get('next'), origin: site.site });
    to = path === '/' ? CLIENT_START : path;
  }
  // The whole address: a path that starts with two slashes would name another site.
  return new Response(null, { status: 307, headers: { Location: `${site.site}${to}`, 'Cache-Control': 'private, no-store' } });
}

const robots = () => text(200, process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true'
  ? 'User-Agent: *\nAllow: /\nDisallow: /api/\n'
  : 'User-Agent: *\nDisallow: /\n');

async function answer(request, { params }) {
  const { what } = await params;
  const site = siteOfHost(request.headers.get('host'));
  if (site?.role === 'portal' && ['GET', 'HEAD'].includes(request.method)) {
    if (what === 'home') return home(request, site);
    if (what === 'robots') return robots();
  }
  if (site?.role === 'portal' && what === 'moved') return new Response(null, { status: 204, headers: { 'Cache-Control': 'private, no-store' } });
  return text(404, 'Not found');
}

export {
  answer as GET, answer as HEAD, answer as POST, answer as PUT, answer as PATCH, answer as DELETE, answer as OPTIONS,
};
