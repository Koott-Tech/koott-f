#!/usr/bin/env node
/**
 * Every setting of the site, in one list (parallel AWS story 9.2). koott-b's are in its own
 * config/env.js; the release reads both.
 *
 *   npm run settings              the list, to read
 *   npm run settings -- --json    the same for the release: [{ name, when, secret, needed, … }]
 *
 *   name     as the code reads it
 *   when     build: written into the image, so one image is for one environment, and everyone can
 *            read it. run: read when the container starts, never in the image
 *   secret   true: never printed, and only ever `run`
 *   doc      what it does
 *   default  what the code takes when it is not set
 *   needed   the environments that do not go out without it
 *   must     the one value an environment may have ('' means not set)
 *   only     the values it may have
 *   without  { name, value }: not needed when that other setting has that value
 *   sameAs   koott-b's setting that holds the same value
 *   who      supplies it: the user | the founder | the Koott team | made by us | fixed in code
 *
 * A new setting in the code without an entry here, or an entry without a `who`, fails the tests
 * (src/__tests__/siteSettings.test.js).
 */
import { pathToFileURL } from 'node:url';

export const ENVIRONMENTS = ['staging', 'production'];
export const WHO = ['the user', 'the founder', 'the Koott team', 'made by us', 'fixed in code'];

const BOTH = ENVIRONMENTS;
const build = (name, about) => ({ name, when: 'build', secret: false, ...about });
const run = (name, about) => ({ name, when: 'run', secret: false, ...about });
const OFF = { only: ['true', 'false'], default: 'false' };

export const SETTINGS = [
  // Addresses
  build('NEXT_PUBLIC_API_URL', { needed: BOTH, who: 'fixed in code', doc: "koott-b's address as a browser reaches it, with /api at the end" }),
  build('NEXT_PUBLIC_SITE_URL', { needed: BOTH, who: 'fixed in code', must: { production: 'https://www.koott.in' }, doc: 'The address each page gives search engines as its own; also in the structured data and the sitemap' }),
  build('NEXT_PUBLIC_APP_URL', { needed: BOTH, who: 'fixed in code', doc: "The site's own address, for the page Razorpay returns to" }),
  build('SITE_ADDRESSES', { needed: ['production'], who: 'fixed in code', sameAs: 'SITE_ADDRESSES', doc: 'The two addresses of the site and their APIs: main <site> <api> <cookie domain>, portal <site> <api> <cookie domain>. Not set: one address' }),
  build('NEXT_PUBLIC_ALLOW_INDEXING', { needed: BOTH, who: 'fixed in code', must: { staging: 'false', production: 'true' }, default: 'false', doc: 'true: search engines may list the site. A copy for trying things must never say so' }),

  // Sign-in and payments
  build('NEXT_PUBLIC_GOOGLE_SIGN_IN', { needed: BOTH, who: 'fixed in code', only: ['supabase', 'direct'], default: 'supabase', sameAs: 'GOOGLE_SIGN_IN', doc: 'How "Continue with Google" works: through Supabase, or direct through koott-b' }),
  build('NEXT_PUBLIC_SUPABASE_URL', { needed: BOTH, who: 'the user', without: { name: 'NEXT_PUBLIC_GOOGLE_SIGN_IN', value: 'direct' }, doc: "The Supabase project's address: for Google sign-in through it, and for pictures still stored there" }),
  build('NEXT_PUBLIC_SUPABASE_ANON_KEY', { needed: BOTH, who: 'the user', without: { name: 'NEXT_PUBLIC_GOOGLE_SIGN_IN', value: 'direct' }, doc: "Supabase's public key, for Google sign-in through it" }),
  build('NEXT_PUBLIC_RAZORPAY_KEY_ID', { needed: [], who: 'the user', doc: "Razorpay's public key id, for an order that comes without one; koott-b sends it with every order" }),

  // Contact
  build('NEXT_PUBLIC_OPERATIONS_WHATSAPP', { needed: [], who: 'the Koott team', doc: "The operations team's WhatsApp number, digits only. Not set: the support number" }),
  build('NEXT_PUBLIC_FREE_ASSESSMENT_PSYCHOLOGIST_EMAIL', { needed: [], who: 'the Koott team', doc: 'The account that gives the free assessments. Not set: the one in the code' }),

  // What is shown or measured
  build('NEXT_PUBLIC_DEMO_MEDIA', { needed: BOTH, who: 'fixed in code', only: ['true', 'false'], must: { production: 'false' }, default: 'true', doc: 'Placeholder stories, videos and podcasts on therapist profiles that have none of their own' }),
  build('NEXT_PUBLIC_ENABLE_DEV_PAGES', { needed: [], who: 'fixed in code', only: ['google-sign-in'], must: { production: '' }, doc: 'google-sign-in: the test page of Google sign-in opens, for a staging copy. The journeys open all pages under /dev with true' }),
  build('NEXT_PUBLIC_ERROR_TRACKING', { needed: BOTH, who: 'fixed in code', only: ['on', 'off'], default: 'off', doc: 'on: errors are written to the log, without personal data' }),
  build('NEXT_PUBLIC_GOOGLE_ADS_ENABLED', { needed: [], who: 'the user', ...OFF, doc: 'Google Ads counts bookings' }),
  build('NEXT_PUBLIC_GOOGLE_ADS_ID', { needed: [], who: 'the Koott team', doc: "The Google Ads account's id" }),
  build('NEXT_PUBLIC_GOOGLE_ADS_LABEL', { needed: [], who: 'the Koott team', doc: 'The label of the booking conversion in Google Ads' }),
  build('NEXT_PUBLIC_GA_ENABLED', { needed: [], who: 'the user', ...OFF, doc: 'Google Analytics counts visits' }),
  build('NEXT_PUBLIC_GA_MEASUREMENT_ID', { needed: [], who: 'the Koott team', doc: "The Google Analytics stream's id" }),
  build('NEXT_PUBLIC_META_PIXEL_ENABLED', { needed: [], who: 'the user', ...OFF, doc: 'The Meta pixel counts visits' }),
  build('NEXT_PUBLIC_META_PIXEL_ID', { needed: [], who: 'the Koott team', doc: "The Meta pixel's id" }),
  build('NEXT_PUBLIC_POSTHOG_KEY', { needed: [], who: 'the user', doc: 'PostHog, off while this is not set' }),
  build('NEXT_PUBLIC_POSTHOG_BACKEND_DOMAIN', { needed: [], who: 'fixed in code', doc: "koott-b's name, for PostHog's session headers" }),

  // Read when the container starts
  run('API_INTERNAL_URL', { needed: [], who: 'fixed in code', doc: "koott-b's address inside the network, with /api. Not set: the site's server uses the public one" }),
  run('SESSION_COOKIE_NAME', { needed: BOTH, who: 'made by us', default: 'koott_session', sameAs: 'SESSION_COOKIE_NAME', doc: 'The name of the sign-in cookie, one of its own for each environment. A new name signs everybody out once' }),
  run('SITE_CALL_SECRET', { needed: ['production'], secret: true, who: 'made by us', sameAs: 'SITE_CALL_SECRET', doc: 'Tells koott-b which address a page was opened on. 32 visible characters or more' }),
  run('CONTACT_RELAY_SECRET', { needed: BOTH, secret: true, who: 'made by us', sameAs: 'CONTACT_RELAY_SECRET', doc: "Lets koott-b count the site's visitors one by one. 32 visible characters or more" }),
  run('REVALIDATE_SECRET', { needed: BOTH, secret: true, who: 'made by us', sameAs: 'FRONTEND_REVALIDATE_SECRET', doc: 'koott-b shows it when it says that a page changed' }),
  run('RESEND_API_KEY', { needed: [], secret: true, who: 'the user', doc: 'Sends the contact form by email as well. Not set: the enquiry is saved in koott-b only' }),
  run('RESEND_FROM', { needed: [], who: 'the user', doc: 'The sender of those emails' }),
  run('RESEND_FROM_EMAIL', { needed: [], who: 'the user', doc: 'The older name of RESEND_FROM' }),
  run('CONTACT_TO', { needed: [], who: 'the Koott team', default: 'admin@koott.in', doc: 'Who receives those emails' }),
  run('LOG_LEVEL', { needed: [], who: 'fixed in code', default: 'info', doc: 'How much the server writes to its log' }),
];

/** Read in the code, and nobody supplies them. */
export const NOT_SETTINGS = {
  NODE_ENV: 'Node; the image says production',
  PORT: 'the image says 3000',
  HOSTNAME: 'the image says 0.0.0.0',
  NEXT_RUNTIME: 'Next',
  NEXT_PHASE: 'Next',
  NEXT_OUTPUT: 'the Dockerfile, for its own build',
  NEXT_DIST_DIR: 'the test runs, for a build folder of their own',
  KOOTT_BUILT_SITES: 'next.config.mjs, from SITE_ADDRESSES',
  KOOTT_GIT_COMMIT: 'the build command; /health shows it',
};

const has = (values, name) => typeof values[name] === 'string' && values[name].trim() !== '';

/**
 * What is wrong with these values for this environment: [{ name, problem }], and never a value.
 * `when` picks the ones of the build or of the running container.
 */
export function problems(environment, when, values) {
  if (!ENVIRONMENTS.includes(environment)) throw new Error(`The environment is one of: ${ENVIRONMENTS.join(', ')}.`);
  const found = [];
  const say = (name, problem) => found.push({ name, problem });
  for (const s of SETTINGS.filter((x) => x.when === when)) {
    const set = has(values, s.name);
    const must = s.must?.[environment];
    if (must === '') {
      if (set) say(s.name, `must not be set in ${environment}`);
    } else if (!set) {
      const spared = s.without && (values[s.without.name] || '').trim() === s.without.value;
      if (s.needed.includes(environment) && !spared) say(s.name, 'is missing');
    } else if (must !== undefined && values[s.name] !== must) {
      say(s.name, `must be ${must} in ${environment}`);
    } else if (s.only && !s.only.includes(values[s.name])) {
      say(s.name, `must be one of: ${s.only.join(', ')}`);
    }
  }
  // Next writes any NEXT_PUBLIC_ name the code reads into the browser's files, so a slip of the pen shows here.
  if (when === 'build') {
    Object.keys(values).filter((n) => n.startsWith('NEXT_PUBLIC_') && has(values, n) && !SETTINGS.some((s) => s.name === n))
      .forEach((n) => say(n, 'is no setting of the site'));
  }
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const text = () => SETTINGS.map((s) => [
    `${s.name}  (${s.when}${s.secret ? ', secret' : ''})`,
    `  ${s.doc}`,
    `  needed: ${s.needed.join(', ') || 'no'}${s.without ? `, but not with ${s.without.name}=${s.without.value}` : ''}   from: ${s.who}${s.default ? `   not set: ${s.default}` : ''}${s.sameAs ? `   same as koott-b's ${s.sameAs}` : ''}`,
    ...Object.entries(s.must || {}).map(([env, v]) => `  ${env}: ${v || 'not set'}`),
  ].join('\n')).join('\n\n');
  process.stdout.write(`${process.argv.includes('--json') ? JSON.stringify(SETTINGS) : text()}\n`);
}
