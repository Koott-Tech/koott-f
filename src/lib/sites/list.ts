/**
 * The addresses one build of the site serves (story 8.1). Not set: one address, from
 * NEXT_PUBLIC_API_URL and NEXT_PUBLIC_SITE_URL, as always.
 *
 *   SITE_ADDRESSES=main <site> <api> <cookie domain>, portal <site> <api> <cookie domain>
 *
 *   main http://www.koott.localhost:3000 http://api.koott.localhost:5001 koott.localhost,
 *   portal http://mykoott.localhost:3000 http://api.mykoott.localhost:5001 mykoott.localhost
 *
 * Two entries with a comma between them, four parts each with spaces between them. The two
 * words may stand in either order. koott-b reads the same setting under the same name, and the
 * cases in __tests__/cases.json hold for both. An address is scheme, name and port only: no
 * path, no slash at the end. A site's twin (with `www.` or without it) needs no entry: it is
 * sent to the site.
 *
 * Names are compared without their port, as Next compares a redirect's host, so no two of the
 * addresses may differ by port alone.
 *
 * Read when the site is built (next.config.mjs) and never after. next.config.mjs imports this
 * file, so it is plain, erasable TypeScript with no imports, like lib/api/config.
 */

export const SITES_NAME = 'SITE_ADDRESSES';

export interface Site {
  role: 'main' | 'portal';
  /** https://www.koott.in */
  site: string;
  /** https://api.koott.in (its calls start at `${api}/api`) */
  api: string;
  /** koott.in */
  cookie: string;
}

const ROLES = ['main', 'portal'];

/** A name without its port. */
const nameOf = (address: string): string => new URL(address).hostname;

/** The same name with `www.` or without it. */
export const twinOf = (name: string): string => (name.startsWith('www.') ? name.slice(4) : `www.${name}`);

const isLocal = (name: string): boolean => name === 'localhost' || name.endsWith('.localhost');

const NAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;

/** Endings anyone can register a name under: a cookie for one would reach strangers' sites. */
const SHARED_SECOND_LEVEL = /^(ac|co|com|edu|firm|gen|gov|ind|info|mil|net|nic|org|res)\.[a-z]{2}$/;
const SHARED_HOSTS = [
  'amazonaws.com', 'azurewebsites.net', 'cloudfront.net', 'duckdns.org', 'firebaseapp.com', 'github.io', 'herokuapp.com',
  'netlify.app', 'ngrok-free.app', 'ngrok.io', 'nip.io', 'onrender.com', 'pages.dev', 'sslip.io', 'vercel.app', 'web.app', 'workers.dev',
];
const isPublicEnding = (domain: string): boolean =>
  !domain.includes('.') || SHARED_SECOND_LEVEL.test(domain) || SHARED_HOSTS.includes(domain) || domain.endsWith('.amazonaws.com');

const under = (name: string, domain: string): boolean => name === domain || name.endsWith(`.${domain}`);

/** An address as the list writes it, or why it is not one. */
function addressProblem(what: string, address: string): string | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return `the ${what} "${address}" is not an address (https://name)`;
  }
  if (!/^https?:$/.test(url.protocol) || url.origin !== address || !NAME.test(url.hostname)) {
    return `the ${what} "${address}" must be only https://name, in small letters, with no path and no slash at the end`;
  }
  if (url.protocol === 'http:' && !isLocal(url.hostname)) return `the ${what} "${address}" must use https (http is for names under .localhost)`;
  return null;
}

/**
 * The list, or [] when it is not set. Throws on the first thing wrong, naming the entry.
 * @param value the setting as written
 */
export function parseSites(value: string | null | undefined): Site[] {
  if (!value || !value.trim()) return [];
  const sites: Site[] = [];
  /** Every name taken so far, and who has it. */
  const taken = new Map<string, string>();

  value.split(',').forEach((entry, i) => {
    const parts = entry.trim().split(/\s+/).filter(Boolean);
    const [role, site, api, cookie] = parts;
    const fail = (why: string): never => {
      throw new Error(`${SITES_NAME}, entry ${i + 1} (${entry.trim() || 'empty'}): ${why}.`);
    };
    if (parts.length !== 4) fail(`it needs four parts, "main" or "portal", the site, its API and the cookie domain, and has ${parts.length}`);
    if (!ROLES.includes(role)) fail(`it must start with "main" or "portal", not "${role}"`);
    if (sites.some((s) => s.role === role)) fail(`there is already a "${role}" entry`);
    const problem = addressProblem('site', site) || addressProblem('API', api);
    if (problem) fail(problem);
    if (new URL(site).protocol !== new URL(api).protocol) fail('the site and its API must both use https');
    if (!NAME.test(cookie)) fail(`the cookie domain "${cookie}" must be only a name, such as koott.localhost`);
    if (/(^|\.)\d+$/.test(cookie) || isPublicEnding(cookie)) fail(`the cookie domain "${cookie}" is not one owner's: its cookie would reach other people's sites`);
    for (const [what, address] of [['site', site], ['API', api]]) {
      if (!under(nameOf(address), cookie)) fail(`the ${what} ${nameOf(address)} is not under the cookie domain "${cookie}"`);
    }
    const other = sites.find((s) => under(s.cookie, cookie) || under(cookie, s.cookie));
    if (other) fail(`its cookie domain "${cookie}" and the ${other.role} entry's "${other.cookie}" would share cookies`);
    const names: [string, string][] = [
      [nameOf(site), `the ${role} site`], [twinOf(nameOf(site)), `the ${role} site's twin`], [nameOf(api), `the ${role} API`],
    ];
    for (const [name, who] of names) {
      if (taken.has(name)) fail(`${name} is there twice, as ${taken.get(name)} and as ${who}`);
      taken.set(name, who);
    }
    sites.push({ role: role as Site['role'], site, api, cookie });
  });

  const missing = ROLES.find((role) => !sites.some((s) => s.role === role));
  if (missing) throw new Error(`${SITES_NAME}: the "${missing}" entry is missing. Without the setting the site runs on one address.`);
  return sites;
}

const DEFAULT_SITE = 'https://www.koott.in';

/** The older settings name the main address too, and must not say another one. */
export function assertMainAgrees(sites: Site[], env: Record<string, string | undefined>): void {
  const main = sites.find((s) => s.role === 'main');
  if (!main) return;
  const say = (name: string, value: string, wanted: string): void => {
    if (value.trim().replace(/\/+$/, '') !== wanted) {
      throw new Error(`${name} is "${value}", but the main entry of ${SITES_NAME} makes it ${wanted}.`);
    }
  };
  say('NEXT_PUBLIC_API_URL', env.NEXT_PUBLIC_API_URL || '', `${main.api}/api`);
  say(env.NEXT_PUBLIC_SITE_URL ? 'NEXT_PUBLIC_SITE_URL' : 'NEXT_PUBLIC_APP_URL (or NEXT_PUBLIC_SITE_URL)', env.NEXT_PUBLIC_SITE_URL || env.NEXT_PUBLIC_APP_URL || DEFAULT_SITE, main.site);
}
