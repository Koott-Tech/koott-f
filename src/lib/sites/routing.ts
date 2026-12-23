/**
 * What next.config.mjs adds when one build serves two addresses (story 8.1, lib/sites/list):
 * who opens in place on the portal address, where everything else goes, and a 404 for a name
 * that is not in the list. All of it is fixed by the build and matched on the request's own
 * `Host`, so no page turns dynamic and one file serves both addresses.
 *
 *   www.koott.in       every page and redirect as with no list
 *   mykoott.com        IN_PLACE opens; `/` is /api/portal/home; the rest is one 308 to the same
 *                      page on www.koott.in, or to the page it became there
 *   koott.in, www.mykoott.com   one 308 to where the address above it would send them
 *   any other name     /api/portal/unknown, a plain 404. /health answers on every name.
 *
 * Next itself answers two things before any of this, on every name: `//` in an address and a
 * slash at its end, each with a redirect to the tidy address on the same name.
 *
 * A move inside the app asks for a page's data, not the page (the `rsc` header). A browser would
 * refuse to follow that request to another site and write an error, so on the portal address it
 * gets an empty answer (/api/portal/moved), on which Next opens the address as a page.
 *
 * next.config.mjs imports this file: plain, erasable TypeScript with no imports.
 */

interface SiteEntry { role: string; site: string }
interface Condition { type: string; key?: string; value?: string }
export interface Redirect {
  source: string;
  destination: string;
  permanent: boolean;
  has?: Condition[];
  missing?: Condition[];
}
interface Rewrite { source: string; destination: string; has?: Condition[]; missing?: Condition[] }

/** Page addresses, with all below them, that open on the portal address. */
export const IN_PLACE = [
  // the staff portals (lib/staffRoles PORTAL_ROLES)
  'admin', 'superadmin', 'finance', 'hr', 'marketing', 'operations', 'psychologist', 'staff', 'tasks',
  'staff-login', 'login', 'auth', 'profile', 'payment', 'assessments',
  // what the pages call and load
  'api', '_next', 'posthog', 'health',
  // two old pages that ask koott-b where to go; they answer with the final address themselves
  'therapist-profile', 'career',
];
/** Files the app itself serves at the top (src/app). */
const APP_FILES = ['favicon.ico', 'icon.png', 'robots.txt'];

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const hostOf = (site: string): string => new URL(site).hostname;
const twin = (name: string): string => (name.startsWith('www.') ? name.slice(4) : `www.${name}`);
const onHost = (...names: string[]): Condition => ({ type: 'host', value: `(?:${names.map(escape).join('|')})` });
/** A move inside the app, asking for a page's data. */
const RSC: Condition = { type: 'header', key: 'rsc' };

/**
 * What follows the first `/` of an address that opens in place: a page of IN_PLACE, or a file
 * under public/. A folder of public/ counts only for a file in it, because /events is a page too.
 * @param files public/'s own entries
 */
function inPlacePattern(files: { name: string; folder: boolean }[]): string {
  const sent = (name: string) => escape(encodeURI(name));
  const folders = files.filter((f) => f.folder).map((f) => sent(f.name));
  const single = [...APP_FILES.map(escape), ...files.filter((f) => !f.folder).map((f) => sent(f.name))];
  return [
    `(?:${IN_PLACE.map(escape).join('|')})(?:/|$)`,
    `(?:${single.join('|')})$`,
    ...(folders.length ? [`(?:${folders.join('|')})/.*\\.[a-z0-9]+$`] : []),
  ].join('|');
}

/** Everything next.config.mjs needs, or null with no list. */
export function siteRouting(sites: SiteEntry[], files: { name: string; folder: boolean }[]) {
  const main = sites.find((s) => s.role === 'main');
  const portal = sites.find((s) => s.role === 'portal');
  if (!main || !portal) return null;
  const MAIN = hostOf(main.site);
  const PORTAL = hostOf(portal.site);
  const inPlace = inPlacePattern(files);
  const opensInPlace = new RegExp(`^/(?:${inPlace})`, 'i');
  const moved = `/:path((?!(?:${inPlace})).+)`;

  /** Today's redirects, for each name: straight to the final address where the page is on the other site. */
  function redirects(own: Redirect[]): Redirect[] {
    const rules = own.flatMap((rule): Redirect[] => {
      const { has = [], missing = [], ...r } = rule;
      const at = (names: string[], destination: string, more: Condition[] = []): Redirect => ({
        ...r, destination, has: [onHost(...names), ...has], ...(missing.length || more.length ? { missing: [...missing, ...more] } : {}),
      });
      if (opensInPlace.test(r.destination.split(/[?#]/)[0])) {
        return [
          at([MAIN, PORTAL], r.destination),
          at([twin(MAIN)], `${main!.site}${r.destination}`),
          at([twin(PORTAL)], `${portal!.site}${r.destination}`),
        ];
      }
      return [at([MAIN], r.destination), at([twin(MAIN), PORTAL, twin(PORTAL)], `${main!.site}${r.destination}`, [RSC])];
    });
    return [
      ...rules,
      { source: moved, has: [onHost(PORTAL, twin(PORTAL))], missing: [RSC], destination: `${main!.site}/:path*`, permanent: true },
      { source: '/:path((?!health$).*)', has: [onHost(twin(PORTAL))], destination: `${portal!.site}/:path*`, permanent: true },
      { source: '/:path((?!health$).*)', has: [onHost(twin(MAIN))], destination: `${main!.site}/:path*`, permanent: true },
    ];
  }

  /** Before any page or file is looked up. */
  const beforeFiles: Rewrite[] = [
    // `.+`: with no name at all it is Next asking itself for a picture to resize.
    { source: '/:path((?!health$).*)', has: [{ type: 'host', value: `(?!${onHost(MAIN, PORTAL).value}$).+` }], destination: '/api/portal/unknown' },
    { source: '/', has: [onHost(PORTAL)], missing: [RSC], destination: '/api/portal/home' },
    { source: '/', has: [onHost(PORTAL), RSC], destination: '/api/portal/moved' },
    { source: moved, has: [onHost(PORTAL), RSC], destination: '/api/portal/moved' },
    { source: '/robots.txt', has: [onHost(PORTAL)], destination: '/api/portal/robots' },
  ];

  return { redirects, beforeFiles, portal: onHost(PORTAL) };
}
