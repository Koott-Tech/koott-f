/**
 * The Content-Security-Policy (AD-13, story 10.2): one static header, built here
 * from a host list and set on every response by next.config.mjs headers(). No
 * nonce (a nonce would make every page dynamic and end the static and revalidated
 * pages), no proxy.js. It ships report-only: nothing is blocked; the browser posts
 * what the policy would have blocked to /api/csp-report, which logs one redacted
 * line. It is enforced once the journeys and the demo show no reports.
 *
 * `'unsafe-inline'` stays in script-src for Next's own inline scripts (the cost
 * AD-13 accepts); the policy still limits where scripts load from and where data
 * can be sent, and the session cookie is httpOnly (AD-12).
 *
 * Adding a vendor: put its hosts in HOSTS under the directives it needs, then run
 * the journeys (they fail on any report). Google and Meta are in the policy only
 * when their switch and ids are set (SWITCHED, story 6.1). Image hosts come from
 * images.remotePatterns in next.config.mjs, so a new image host is added there.
 *
 * next.config.mjs imports this file, so it is plain, erasable TypeScript with no
 * imports (Node strips the types; package.json here makes it ESM), like lib/api/config.
 */

/** Same-origin route the browser reports to (src/app/api/csp-report/route.js). */
export const CSP_REPORT_PATH = '/api/csp-report';
/** The Reporting API group name (Reporting-Endpoints header + report-to). */
export const CSP_REPORT_GROUP = 'csp-endpoint';

/** Third-party hosts each directive allows, by vendor. */
export const HOSTS = {
  // Google Analytics 4 (analytics/google.js), no advertising features. Google's list:
  // developers.google.com/tag-platform/security/guides/csp
  googleAnalytics: {
    script: ['https://www.googletagmanager.com'],
    connect: ['https://www.googletagmanager.com', 'https://*.google-analytics.com', 'https://*.google.com'],
    img: ['https://www.googletagmanager.com', 'https://*.google-analytics.com'],
    frame: ['https://www.googletagmanager.com'],
  },
  // Google Ads conversions (analytics/google.js), the same list. Google also asks for each
  // country's own google domain; only India's is here, others would show as reports.
  googleAds: {
    script: ['https://www.googletagmanager.com', 'https://www.googleadservices.com', 'https://www.google.com'],
    connect: ['https://www.googletagmanager.com', 'https://www.googleadservices.com', 'https://www.google.com',
      'https://googleads.g.doubleclick.net', 'https://pagead2.googlesyndication.com', 'https://www.google.co.in',
      'https://ad.doubleclick.net'],
    img: ['https://www.googletagmanager.com', 'https://www.googleadservices.com', 'https://www.google.com',
      'https://googleads.g.doubleclick.net', 'https://pagead2.googlesyndication.com', 'https://www.google.co.in'],
    frame: ['https://www.googletagmanager.com'],
  },
  // Meta Pixel (analytics/meta.js).
  metaPixel: {
    script: ['https://connect.facebook.net'],
    connect: ['https://www.facebook.com', 'https://connect.facebook.net'],
    img: ['https://www.facebook.com'],
  },
  // Razorpay Checkout (checkout.js in the page; its form runs in Razorpay's own frame).
  razorpay: {
    script: ['https://checkout.razorpay.com'],
    connect: ['https://api.razorpay.com', 'https://lumberjack.razorpay.com', 'https://checkout.razorpay.com'],
    frame: ['https://api.razorpay.com', 'https://checkout.razorpay.com'],
    img: ['https://cdn.razorpay.com'],
  },
  // PostHog: first-party through the /posthog rewrite; its assets host for lazy-loaded scripts.
  posthog: {
    script: ['https://us-assets.i.posthog.com'],
    connect: ['https://us.i.posthog.com', 'https://us-assets.i.posthog.com'],
  },
  // Embedded videos (VideosShowcase, the therapist profile's stories) and their thumbnails.
  video: {
    frame: ['https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://player.vimeo.com'],
    img: ['https://img.youtube.com', 'https://i.ytimg.com', 'https://i.vimeocdn.com'],
  },
  // Pictures the site's own copy points at (home page cards).
  pictures: { img: ['https://images.unsplash.com'] },
  // Google Fonts stylesheets two blog screens still @import (next/font serves the rest).
  googleFonts: { style: ['https://fonts.googleapis.com'], font: ['https://fonts.gstatic.com'] },
} as const;

type Directive = 'script' | 'connect' | 'img' | 'frame' | 'media' | 'style' | 'font';

/**
 * The vendors allowed only when this build has them switched on (story 6.1). The caller
 * passes analytics/platforms' answer; a vendor that is missing or null is left out.
 */
export const SWITCHED = ['googleAnalytics', 'googleAds', 'metaPixel'] as const;
export type PlatformsOn = Partial<Record<(typeof SWITCHED)[number], unknown>>;

const hostsFor = (directive: Directive, on: PlatformsOn): string[] =>
  Object.entries(HOSTS)
    .filter(([vendor]) => !(SWITCHED as readonly string[]).includes(vendor) || Boolean(on[vendor as keyof PlatformsOn]))
    .flatMap(([, hosts]) => ((hosts as Record<string, readonly string[]>)[directive] ?? []) as string[]);

/** An origin (scheme://host[:port]) from a URL, or null. */
export function originOf(url: string | null | undefined): string | null {
  if (!url || !String(url).trim()) return null;
  try {
    const u = new URL(String(url).trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin : null;
  } catch {
    return null;
  }
}

/** The WebSocket origin for an http(s) origin (koott-b's socket.io). */
const socketOrigin = (origin: string): string => origin.replace(/^http/, 'ws');

export interface RemotePattern {
  protocol?: string;
  hostname: string;
  port?: string;
}

/** A CSP source per images.remotePatterns entry (a pattern with no port allows any port, as Next does). */
export function imageSources(patterns: readonly RemotePattern[] = []): string[] {
  return patterns.map((p) => {
    const scheme = (p.protocol || 'https').replace(/:$/, '');
    const port = p.port ? `:${p.port}` : (scheme === 'http' ? ':*' : '');
    return `${scheme}://${p.hostname}${port}`;
  });
}

export interface CspInput {
  /** koott-b's base the browser calls (NEXT_PUBLIC_API_URL). */
  apiUrl?: string | null;
  /** Supabase, for Google sign-in (NEXT_PUBLIC_SUPABASE_URL). */
  supabaseUrl?: string | null;
  /** Does Google sign-in call Supabase? Not in a direct build (lib/api/googleSetting): the browser only
   *  goes to Google's page, which no directive governs, so the policy names neither. Default true. */
  supabaseSignIn?: boolean;
  /** images.remotePatterns from next.config.mjs. */
  remotePatterns?: readonly RemotePattern[];
  /** `next dev`: React's dev tools need eval, and the dev server's own socket. */
  dev?: boolean;
  /** The advertising and analytics platforms that are on (analytics/platforms). None by default. */
  platforms?: PlatformsOn;
}

const unique = (list: (string | null | undefined)[]): string[] => [...new Set(list.filter(Boolean) as string[])];

/** The directives, in order: [name, sources]. */
export function cspDirectives({ apiUrl, supabaseUrl, supabaseSignIn = true, remotePatterns = [], dev = false, platforms = {} }: CspInput = {}): [string, string[]][] {
  const hosts = (directive: Directive) => hostsFor(directive, platforms);
  const api = originOf(apiUrl);
  const supabase = originOf(supabaseUrl);
  const images = imageSources(remotePatterns);
  return [
    ['default-src', ["'self'"]],
    ['script-src', unique(["'self'", "'unsafe-inline'", dev ? "'unsafe-eval'" : null, ...hosts('script')])],
    ['style-src', unique(["'self'", "'unsafe-inline'", ...hosts('style')])],
    // No Supabase here or in media-src: files are shown from this site's address (story 8.3).
    ['img-src', unique(["'self'", 'data:', 'blob:', api, ...images, ...hosts('img')])],
    ['font-src', unique(["'self'", 'data:', ...hosts('font')])],
    ['connect-src', unique([
      "'self'", api, api ? socketOrigin(api) : null, ...(supabase && supabaseSignIn ? [supabase, socketOrigin(supabase)] : []),
      ...hosts('connect'), dev ? 'ws:' : null,
    ])],
    ['media-src', unique(["'self'", 'blob:', 'data:', api, ...images, ...hosts('media')])],
    ['frame-src', unique(["'self'", 'blob:', ...hosts('frame')])],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'self'"]],
    ['report-uri', [CSP_REPORT_PATH]],
    ['report-to', [CSP_REPORT_GROUP]],
  ];
}

/** The header value: `default-src 'self'; script-src …; report-to csp-endpoint`. */
export function buildCsp(input: CspInput = {}): string {
  return cspDirectives(input).map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
}

/**
 * The security headers this story adds, for next.config.mjs headers(): the
 * report-only CSP, where its reports go, and Cross-Origin-Opener-Policy
 * (same-origin-allow-popups: Koott pages keep their popups, e.g. Google sign-in,
 * and no other site's window can reach back into a Koott page). One COOP for every
 * page, /auth/callback included (story 10.6): the Google popup hands its result
 * over on a same-origin BroadcastChannel (lib/googleSignInChannel), not its opener.
 */
export function cspHeaders(input: CspInput = {}): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy-Report-Only', value: buildCsp(input) },
    { key: 'Reporting-Endpoints', value: `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"` },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  ];
}
