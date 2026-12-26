// What a run of the beta's journeys is told, and the guard in front of it (N1 and N5 of
// beta-and-ads.md). Only environment variables; a message names the variable and never its value.
//
//   BETA_URL              the site: https://beta.koott.in, or http://localhost:<port>
//   BETA_API_URL          its API. Left out for the beta: https://api.beta.koott.in
//   SITE_PASSWORD         the beta's shared password (not asked for on localhost)
//   DEMO_USERS_PASSWORD   the one password of the made-up people
//   BETA_THERAPIST        sign-in name of the therapist who is booked, and
//   BETA_OTHER_THERAPIST  of the second one. koott-b's scripts/beta/therapistLogins.js prints both
//
// With a default: BETA_CLIENT, BETA_CLIENT_ABROAD, BETA_ADMIN, BETA_FINANCE, BETA_MARKETING (demo.*
// of koott-b's seedDemoUsers.js) and BETA_THERAPIST_SLUG (the name before the @).
// BETA_STAND_IN_URL: on localhost only, the stand-in for Razorpay (deploy/local-stack/outside.cjs).
// BETA_FILE_WAIT=1: also wait 6 minutes to see a private file's link end.

/** The only addresses these journeys may ever talk to. Each site has its own API. */
const BETA = { site: 'beta.koott.in', api: 'api.beta.koott.in' };
const LOCAL = ['localhost', '127.0.0.1'];
export const ALLOWED_HOSTS = [BETA.site, BETA.api, ...LOCAL];

export const isLocal = (hostname) => LOCAL.includes(hostname);

/**
 * The address as a URL, or an error that names `name` alone. The parsed host is compared whole: no
 * part of a name, no trailing dot, no name or password in front, no other port than https's own.
 */
export function allowedUrl(value, name, hosts = ALLOWED_HOSTS) {
  let url;
  try { url = new URL(String(value)); } catch { throw new Error(`${name} is not an address.`); }
  if (url.username || url.password) throw new Error(`${name} has a name or a password in it. Take it out.`);
  if (!hosts.includes(url.hostname)) throw new Error(`${name} is refused: these journeys only go to ${hosts.join(', ')}. Never to the live site.`);
  if (isLocal(url.hostname) ? !['http:', 'https:'].includes(url.protocol) : url.protocol !== 'https:') throw new Error(`${name} must begin with https://`);
  if (!isLocal(url.hostname) && url.port) throw new Error(`${name} must not have a port.`);
  return url;
}

/** Only the start of an address: no page, no question mark. `path`: the one it may have. */
function originOf(value, name, hosts, path = '/') {
  const url = allowedUrl(value, name, hosts);
  if (!['/', path, `${path}/`].includes(url.pathname) || url.search || url.hash) throw new Error(`${name} must be the address alone, without a page.`);
  return url;
}

const MADE_UP = /^[a-z0-9._+-]+@(?:(?:[a-z0-9-]+\.)*invalid|example\.test)$/;
function madeUp(value, name) {
  if (!MADE_UP.test(value)) throw new Error(`${name} is not a made-up person: the address must end in .invalid or @example.test.`);
  return value;
}

const demo = (who) => `demo.${who}@demo.koott.invalid`;

export function readSettings(env = process.env) {
  const need = (name, why = '') => {
    const value = String(env[name] ?? '').trim();
    if (!value) throw new Error(`${name} is not set${why}. e2e/beta/settings.mjs says what each variable is.`);
    return value;
  };
  const site = originOf(need('BETA_URL'), 'BETA_URL', [BETA.site, ...LOCAL]);
  const local = isLocal(site.hostname);
  // A page of this Mac beside the beta's API, or the other way round, is never meant.
  const apiHosts = local ? [site.hostname] : [BETA.api];
  const api = originOf(local ? need('BETA_API_URL', ', and on localhost it cannot be guessed') : (env.BETA_API_URL || `https://${BETA.api}`), 'BETA_API_URL', apiHosts, '/api');
  const people = {
    client: madeUp(env.BETA_CLIENT || demo('client'), 'BETA_CLIENT'),
    abroad: madeUp(env.BETA_CLIENT_ABROAD || demo('client.dubai'), 'BETA_CLIENT_ABROAD'),
    admin: madeUp(env.BETA_ADMIN || demo('admin'), 'BETA_ADMIN'),
    finance: madeUp(env.BETA_FINANCE || demo('finance'), 'BETA_FINANCE'),
    marketing: madeUp(env.BETA_MARKETING || demo('marketing'), 'BETA_MARKETING'),
    therapist: madeUp(need('BETA_THERAPIST'), 'BETA_THERAPIST'),
    otherTherapist: madeUp(need('BETA_OTHER_THERAPIST'), 'BETA_OTHER_THERAPIST'),
  };
  if (people.therapist === people.otherTherapist) throw new Error('BETA_THERAPIST and BETA_OTHER_THERAPIST are the same person.');
  const slug = env.BETA_THERAPIST_SLUG || people.therapist.split('@')[0];
  if (!/^[a-z0-9-]+$/.test(slug)) throw new Error('BETA_THERAPIST_SLUG is not the name in a therapist\'s address (small letters, numbers and -).');
  let standIn = null;
  if (env.BETA_STAND_IN_URL) {
    if (!local) throw new Error('BETA_STAND_IN_URL is only for localhost. On the beta Razorpay\'s own test window opens.');
    standIn = originOf(env.BETA_STAND_IN_URL, 'BETA_STAND_IN_URL', LOCAL).origin;
  }
  return {
    local, site: site.origin, api: `${api.origin}/api`, standIn, people, slug,
    sitePassword: local ? '' : need('SITE_PASSWORD', ', and the beta asks for it'),
    password: need('DEMO_USERS_PASSWORD'),
    fileWait: env.BETA_FILE_WAIT === '1',
  };
}

/** Razorpay's key as the page got it. Only a test key may open a window; the key is not repeated. */
export function refuseLiveKey(key) {
  if (/^rzp_live/i.test(String(key))) throw new Error('STOP: this site opens Razorpay with a LIVE key. Nothing was paid. Tell the manager at once.');
  if (!/^rzp_test_/.test(String(key))) throw new Error('This site opened Razorpay without a test key (rzp_test_...). Nothing was paid.');
}

// What may stand behind `npm run beta --`. Everything else is refused, whatever it does: a report, a
// trace, another browser (the closed door to other hosts is Chromium's), another settings file.
const FLAGS = ['--headed', '--list', '-x'];
const CONFIG = 'playwright.beta.config.mjs';

/** Environment variables with which Playwright or Node writes down what is typed, or sends it elsewhere. */
const NOT_SET = ['DEBUG', 'DEBUG_FILE', 'PWDEBUG', 'PW_TEST_REPORTER', 'PWTEST_BLOB_DO_NOT_REMOVE', 'PW_TEST_CONNECT_WS_ENDPOINT', 'SELENIUM_REMOTE_URL', 'NODE_USE_ENV_PROXY'];

/** Playwright's own arguments; its worker processes have none. The run does not begin with any other. */
export function refuseRecording(argv = process.argv, env = process.env) {
  const args = argv.slice(2);
  if (args.length) {
    const refuse = (what) => { throw new Error(`${what} is refused here. After "npm run beta --" only ${FLAGS.join(', ')}, -g and the name of a journey: anything else can write passwords into a file or change how the journeys run.`); };
    if (args.shift() !== 'test') refuse('This way of starting');
    if (args.shift() !== '-c' || !/^(.*\/)?playwright\.beta\.config\.mjs$/.test(args.shift() || '')) refuse(`Another settings file than ${CONFIG}`);
    while (args.length) {
      const arg = args.shift();
      if (arg === '-g') { args.shift(); continue; }
      if (!FLAGS.includes(arg) && !/^[\w./][\w./-]*$/.test(arg)) refuse(arg.startsWith('-') ? arg.split('=')[0] : 'This name');
    }
  }
  const name = NOT_SET.find((n) => env[n]) || (/proxy|inspect/i.test(env.NODE_OPTIONS || '') && 'NODE_OPTIONS');
  if (name) throw new Error(`${name} is set, and with it passwords can be written down or sent elsewhere. Run again without it.`);
}
