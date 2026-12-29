import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PHASE_TEST } from 'next/constants.js';
import { platformWarnings, platforms } from './src/analytics/platforms/index.ts';
import { assertApiConfig } from './src/lib/api/config.ts';
import { assertGoogleSignInSetting, isGoogleSignInDirect } from './src/lib/api/googleSetting.ts';
import { cspHeaders } from './src/lib/security/csp.ts';
import { assertMainAgrees, parseSites } from './src/lib/sites/list.ts';
import { siteRouting } from './src/lib/sites/routing.ts';

// The addresses this build serves (SITE_ADDRESSES, story 8.1). A bad list stops here, naming the
// entry. Not set: [] and null, and everything below is as with one address.
const sites = parseSites(process.env.SITE_ADDRESSES);
const routing = siteRouting(sites, sites.length
  ? fs.readdirSync(new URL('./public', import.meta.url), { withFileTypes: true }).map((f) => ({ name: f.name, folder: f.isDirectory() }))
  : []);

// Search engines are kept out until launch. Set NEXT_PUBLIC_ALLOW_INDEXING=true on the
// production deploy to let them in (app/robots.js, the root metadata, event pages and
// BlogMetaTags read the same flag).
const allowIndexing = process.env.NEXT_PUBLIC_ALLOW_INDEXING === 'true';

// Hosts next/image may fetch from; the CSP's img-src and media-src allow the same
// hosts (lib/security/csp).
const remotePatterns = [
  {
    protocol: 'https',
    hostname: 'picsum.photos',
  },
  // NOTE: Supabase storage URLs are NOT included here because we use a proxy route
  // All Supabase images should go through /api/images/... proxy route which handles
  // authentication and signed URLs properly. Including Supabase here causes Next.js
  // Image Optimization to try fetching directly from Supabase, which fails with 400 errors
  // for private buckets or invalid URLs.
  // Allow images from same domain (for proxy)
  {
    protocol: 'https',
    hostname: 'www.little.care',
  },
  {
    protocol: 'https',
    hostname: 'little.care',
  },
  {
    protocol: 'https',
    hostname: 'www.koott.in',
  },
  {
    protocol: 'https',
    hostname: 'koott.in',
  },
  // YouTube's stills, fetched by this server so the visitor's browser need not (lib/youtube).
  {
    protocol: 'https',
    hostname: 'i.ytimg.com',
  },
  // Development
  {
    protocol: 'http',
    hostname: 'localhost',
  },
  {
    protocol: 'http',
    hostname: '127.0.0.1',
  },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // No X-Powered-By header (SF-01, story 10.2).
  poweredByHeader: false,
  // `next dev` only: let a phone on the same network open the dev server by the
  // Mac's LAN address (Next 16 blocks its scripts from any origin but localhost
  // otherwise). Private ranges only; production ignores this.
  allowedDevOrigins: ['10.*.*.*', '192.168.*.*', '172.*.*.*'],
  // `next dev` only: no Next.js "N" badge in the corner, so demos on a phone
  // show the page as it ships. Build errors still show their overlay.
  devIndicators: false,
  // For lib/api/config: which API belongs to which address. Always written into the build ('' with
  // no list), so nothing in the server's own environment can change it afterwards.
  env: { KOOTT_BUILT_SITES: sites.length ? JSON.stringify(sites.map(({ role, site, api }) => ({ role, site, api }))) : '' },
  // While indexing is off, every response — pages, images, PDFs, API proxies — carries
  // a noindex header, so nothing gets indexed even if a crawler ignores robots.txt.
  async headers() {
    // Security headers on every response (Migration Checklist → Backend → Security).
    // The Content-Security-Policy is static and report-only (AD-13, story 10.2): built
    // from the host list in lib/security/csp with the API and Supabase origins this
    // build talks to, plus Cross-Origin-Opener-Policy. headers() is read once per
    // build, so no page turns dynamic.
    const policy = (apiUrl) => cspHeaders({
      apiUrl,
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      supabaseSignIn: !isGoogleSignInDirect(),
      remotePatterns,
      dev: process.env.NODE_ENV === 'development',
      // Google's and Meta's hosts, only for the platforms that are on (story 6.1).
      platforms: platforms(),
    });
    const security = [
      { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()' },
      ...policy(process.env.NEXT_PUBLIC_API_URL),
    ];
    const noindex = { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' };
    return [
      {
        source: '/:path*',
        headers: allowIndexing
          ? security
          : [...security, noindex],
      },
      // The portal address: its own API in the policy, and no page of it in a search engine. The
      // later rule wins, header by header.
      ...(routing ? [{
        source: '/:path*',
        has: [routing.portal],
        headers: [...policy(sites.find((s) => s.role === 'portal').api), noindex],
      }] : []),
      // The therapists' photos and the profile's own pictures: without this the browser asks about
      // each one again on every page that shows it, and the photo comes in late on the profile.
      ...['/therapists/:file(.*\\.webp)', '/design/profile3/:file(.*)'].map((source) => ({
        source, headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }],
      })),
      // Google's answer is in these pages' address until their first script runs (lib/googleReturn),
      // and style sheets may be asked for before that. No request from them names its address.
      { source: '/auth/google-calendar/callback', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] },
      ...(isGoogleSignInDirect() ? [{ source: '/auth/callback', headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }] }] : []),
      // Pages without data are never drawn again after the build, and Next then lets every cache on
      // the way keep them for a year: after a release they would ask for files that are gone.
      ...['/admin', '/superadmin', '/finance', '/hr', '/marketing', '/operations', '/psychologist', '/staff', '/tasks', '/auth', '/dev', '/board-kit'].map((folder) => ({
        source: `${folder}/:path*`, headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      })),
    ];
  },
  // Strip console.* in production (logs only on localhost/dev)
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production',
  },
  // SWC is now enabled (Babel config moved to Jest-only configuration)
  images: {
    remotePatterns,
    // Also allow unoptimized images if needed (fallback)
    unoptimized: false,
    // Next 16 raised the default cache time to 4 hours and dropped 16 from the
    // default sizes. Keep Next 15's values so images change no sooner or later
    // than before.
    minimumCacheTTL: 60,
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  // Force cache busting
  generateBuildId: async () => {
    return `build-${Date.now()}`;
  },
  // The webpack() fallback for fs, net and tls in browser bundles was removed for
  // Next 16, which builds with Turbopack: no client code imports those modules.
  // Redirect old URLs to canonical psychologist listing
  async redirects() {
    const own = [
      // /about was a second route rendering the same AboutPage. koott.in
      // serves /about-us (and 404s on /about), so that is the indexed URL;
      // this keeps any internal or external /about link working.
      {
        source: '/about',
        destination: '/about-us',
        permanent: true,
      },
      // The old child-psychologist list and its aliases are the therapist listing
      // with "Child & teen" ticked (story 4.1, requirement 11): one 308 each.
      // The bare typo comes before the typo rule below, so it is one hop too;
      // the profiles under /online-child-psychologist/<slug> stay (D3).
      { source: '/online-child-psychologist', destination: '/book-malayali-psychologists?expertise=child-teen', permanent: true },
      { source: '/online-child-psycologist', destination: '/book-malayali-psychologists?expertise=child-teen', permanent: true },
      {
        source: '/online-child-psycologist/:path*',
        destination: '/online-child-psychologist/:path*',
        permanent: true,
      },
      { source: '/psychologists', destination: '/book-malayali-psychologists?expertise=child-teen', permanent: true },
      { source: '/psychologists/', destination: '/book-malayali-psychologists?expertise=child-teen', permanent: true },
      // The client's old dashboard (story 5.2, D10): its reschedule and cancel live in
      // the change sheet on the session now. One 308; the query (?session) rides along.
      { source: '/dashboard', destination: '/profile/sessions', permanent: true },

      // ----- koott.in's own (Wix) paths are the pages' addresses (decision U1,
      // story D6.1). /post/<slug>, /event-details/<slug>, /event-list, /agreement and
      // /refundpolicy are served where koott.in serves them, each with a self
      // canonical (src/app/post, event-details, event-list, agreement, refundpolicy;
      // lib/wixPaths, lib/blog/postHref). The koott-f paths they had before answer
      // ONE 308 to the Wix path, so each page has one canonical URL and no chain.
      { source: '/therapy-agreement', destination: '/agreement', permanent: true },
      { source: '/refund-policy', destination: '/refundpolicy', permanent: true },
      { source: '/events', destination: '/event-list', permanent: true },
      // A slug never has a dot; public/events/*.jpg and *.png are files, not events.
      { source: '/events/:slug([^/.]+)', destination: '/event-details/:slug', permanent: true },
      // /blog/<slug> was a post; /blog/categories, /blog/page and /blog/tags are
      // the hub's own sections (story D6.2), so a bare one of those is not a post.
      { source: '/blog/:slug((?!categories$|page$|tags$)[^/]+)', destination: '/post/:slug', permanent: true },

      // /contact-us was a duplicate of /get-in-touch (koott.in answers 404 for it).
      { source: '/contact-us', destination: '/get-in-touch', permanent: true },
      // Wix leftover (founder sign-off needed, decisions.md U1): kept as a 308.
      { source: '/koottaksharangal', destination: '/blog', permanent: true },

      // /service-page/koottukaari and koottukaari-1 are the Koottukaari (peer
      // listener) plans on koott.in, not people: they go to the plans page.
      // Redirects run before app/service-page/[slug], so these win.
      { source: '/service-page/koottukaari', destination: '/plans-pricing', permanent: true },
      { source: '/service-page/koottukaari-1', destination: '/plans-pricing', permanent: true },
      // Their booking pages too (story 8.2).
      { source: '/booking-calendar/koottukaari', destination: '/plans-pricing', permanent: true },
      { source: '/booking-calendar/koottukaari-1', destination: '/plans-pricing', permanent: true },

      // koott.in shows Dr. Aswathi Usha Raman at an older slug too, and names
      // dr-aswathi-usha-raman as that page's canonical (story 8.2). Every other
      // /booking-calendar/<slug> is answered by app/booking-calendar/[slug].
      { source: '/service-page/aswathy-raman', destination: '/service-page/dr-aswathi-usha-raman', permanent: true },
      { source: '/booking-calendar/aswathy-raman', destination: '/service-page/dr-aswathi-usha-raman', permanent: true },

      // /service-page/:slug is served natively now (app/service-page/[slug]) with
      // the same layout koott.in uses, so it is no longer redirected away.

      // Story 6.3: one address each. /career was a copy of /jobs.
      { source: '/career', destination: '/jobs', permanent: true },
      // A slug with koott.in's en or em dash (%E2%80%93, %E2%80%94; redirects match
      // the path as sent, percent-encoded) is left to app/career/[slug]/route.js,
      // which sends it in one 308 to wherever the role is stored, dashed or plain
      // (story U1, item 9). Every other slug goes straight to /jobs as before.
      { source: '/career/:slug((?:[^/%]|%(?![Ee]2%80%9[34]))+)', destination: '/jobs/:slug', permanent: true },

      // Old Wix event slugs without the month the events carry now: one 308 each
      // to the event's own /event-details/<slug> (served by app/event-details).
      { source: '/event-details/pre-marital-workshop', destination: '/event-details/pre-marital-workshop-march', permanent: true },
      { source: '/event-details/marital-conflict-workshop', destination: '/event-details/marital-conflict-workshop-april', permanent: true },
      { source: '/event-details/positive-parenting-workshop', destination: '/event-details/positive-parenting-workshop-march', permanent: true },

      // Wix pricing plans. The plans page itself (indexed on koott.in) lands on
      // Pricing in one hop (story 8.2, requirement 8), and so do the same page's two other
      // addresses (koott.in sends its own /plans-pricing to /pricing-plans/list). They must
      // stay before the wildcard, which sends every other /pricing-plans/* path to the listing.
      { source: '/pricing-plans', destination: '/plans-pricing', permanent: true },
      { source: '/pricing-plans/list', destination: '/plans-pricing', permanent: true },
      { source: '/pricing-plans/plans-pricing', destination: '/plans-pricing', permanent: true },
      { source: '/pricing-plans/:path*', destination: '/book-malayali-psychologists', permanent: true },

      // The old MyKoott child-therapy template resolves the same CMS rows as the
      // new top-level condition pages, so it renders the right content in the
      // wrong design. Send it to the canonical URL.
      // Two old CMS links name slugs that were never condition pages (production's
      // builder defaults and CMS rows link /counselling/anxiety-sadness, and the
      // placeholder /counselling/depression): each goes straight to its condition
      // page in one hop, before the general rule would send it on to a 404 (U1 item 6).
      { source: '/counselling/anxiety-sadness', destination: '/anxiety-treatment', permanent: true },
      { source: '/counselling/depression', destination: '/depression-treatment', permanent: true },
      { source: '/counselling/:slug', destination: '/:slug', permanent: true },

      // Pages removed in the Phase 0 clean-up (initiative-frontend-consistency).
      // /guide was a near-copy of the old child-psychologist listing, linked as
      // "How it works"; the home page has that section. Client messages were
      // retired; /profile is the account home. The assessment "book" page was a
      // placeholder; the assessment page itself is where booking starts.
      { source: '/guide', destination: '/#how', permanent: true },
      { source: '/messages', destination: '/profile', permanent: true },
      { source: '/profile/messages', destination: '/profile', permanent: true },
      { source: '/assessments/:slug/book', destination: '/assessments/:slug', permanent: true },

      // ----- story U1 (18 Dec URL rule): every address that worked before keeps
      // working. Each page removed below answers one 308 to the page with the same
      // intent; the page files they name are gone (git history), the targets serve.
      // The payment return stub showed "Payment Successful!" to anyone: the client's
      // sessions are where a booking shows, so no false success (item 1).
      { source: '/payment/complete', destination: '/profile/sessions', permanent: true },
      // koott.in's Wix thank-you page, and anything under it, where a booking used to end
      // (story 6.1). A paid booking is counted from koott-b's answer now, never from this
      // address. The query rides along; with a slash at the end Next adds its own hop first.
      { source: '/thank-you-page/:path*', destination: '/profile/sessions', permanent: true },
      // /profile/contact only moved the browser to /profile/profile after loading;
      // the server answers the move now (item 7). Its page file stays.
      { source: '/profile/contact', destination: '/profile/profile', permanent: true },
      // The Event organizer dashboard merged into Marketing (3cb60af7): its home,
      // its registrations list and its event-page editor (item 3).
      { source: '/event-organizer', destination: '/marketing', permanent: true },
      { source: '/event-organizer/events', destination: '/marketing/event-registrations', permanent: true },
      { source: '/event-organizer/events-cms', destination: '/marketing/events-cms', permanent: true },
      { source: '/event-organizer/events-cms/create', destination: '/marketing/events-cms/create', permanent: true },
      { source: '/event-organizer/events-cms/:id/edit', destination: '/marketing/events-cms/:id/edit', permanent: true },
      // Wix admin pages (26807ced): production's "Bookings" nav item and its
      // therapist list (item 4).
      { source: '/admin/wix-discover', destination: '/admin/bookings', permanent: true },
      { source: '/admin/wix-therapists', destination: '/admin/therapists', permanent: true },
      // Developer test pages (item 5).
      { source: '/dev/blog-editor-test', destination: '/admin/blogs/new', permanent: true },
      { source: '/dev/marketing-preview', destination: '/marketing', permanent: true },
      // The condition-page CMS editor (2cd4db2a; condition pages are data in
      // src/data/conditions now). User decision 18 Dec: each old address goes to the
      // staff page-builders' list. Assessment pages, because production's
      // AssessmentsPageBuilder is the counselling page builder with ~160 of ~1,300
      // lines changed (same sections and image slots); Better Parenting's builder
      // differs in ~1,160 (item 10).
      { source: '/admin/counselling', destination: '/admin/assessments', permanent: true },
      { source: '/admin/counselling/create', destination: '/admin/assessments', permanent: true },
      { source: '/admin/counselling/edit/:id', destination: '/admin/assessments', permanent: true },
      { source: '/superadmin/counselling', destination: '/admin/assessments', permanent: true },

      // ----- live URLs with no page behind them -----------------------------
      // Each of these is a Wix app on koott.in rather than a content page, so
      // there is nothing to port: a forum Wix has discontinued, a workshops
      // widget, a quiz, and three "How can we help you?" concern pickers. They
      // are indexed and linked, so they point at the nearest real page instead
      // of dying. One permanent (308) hop each, so search engines move the URL
      // to its target (epic-seo-parity R4, user decision 2026-12-08). A later
      // epic that moves a target updates the destination here; the SEO check
      // (npm run seo:check) fails on a second hop. These Wix leftovers keep their
      // 308 only with the founder's sign-off (decision U1; held in decisions.md).
      { source: '/community/:path*', destination: '/blog', permanent: true },
      { source: '/workshops', destination: '/event-list', permanent: true },
      { source: '/depression-test', destination: '/depression-treatment', permanent: true },
      { source: '/feedback', destination: '/get-in-touch', permanent: true },
      { source: '/teens-feelings', destination: '/book-malayali-psychologists', permanent: true },
      { source: '/couple-feelings', destination: '/book-malayali-psychologists', permanent: true },
      { source: '/indvidual-feelings', destination: '/book-malayali-psychologists', permanent: true },

      // koott.in's noindex "Book a Therapist" list, which live Meta ads open (found
      // 22 Dec; not in the sitemap). Same intent: the therapist listing.
      { source: '/booktherapist', destination: '/book-malayali-psychologists', permanent: true },

      // ----- koott.in pages outside its sitemap, found by npm run live:check (story 8.2).
      // Each goes to the page that is the same thing, never to a hub for want of better.
      // koott.in names /book-malayali-psychologists as the first one's canonical, and
      // sends the second one to the first.
      { source: '/bestmalayalipsychologists', destination: '/book-malayali-psychologists', permanent: true },
      { source: '/bookpsychologist-online', destination: '/book-malayali-psychologists', permanent: true },
      // koott.in's own redirects, to the same pages.
      { source: '/couples-counselling', destination: '/online-couples-therapy', permanent: true },
      { source: '/eatingdisordertreatment', destination: '/eating-disorder-treatment', permanent: true },
      { source: '/online-counseling', destination: '/online-counseling-in-kerala', permanent: true },
      { source: '/personality-disorder-treatment', destination: '/personality-disorder-management', permanent: true },
      { source: '/copy-of-anxiety', destination: '/psychology-internships', permanent: true },
      // The bare address only: the therapists' pictures live under /therapists/.
      { source: '/therapists', destination: '/psychology-internships', permanent: true },
      { source: '/home', destination: '/general-issues', permanent: true },
      // koott.in sends it to /bestmalayalipsychologists, which itself moves here: one step.
      { source: '/book-online', destination: '/book-malayali-psychologists', permanent: true },
      { source: '/copy-of-depression', destination: '/mood-disorder-treatment', permanent: true },
      { source: '/malayali-psychologist-list', destination: '/book-malayali-psychologists', permanent: true },
      // The bare address shows this workshop on koott.in, and names it as its canonical.
      { source: '/event-details', destination: '/event-details/positive-parenting-workshop-march', permanent: true },
      // The parts of koott.in's sitemap, which search engines keep asking for by name: this
      // site has one sitemap. (The jobs part's name is Wix's own id for that list.)
      ...[
        'blog-posts', 'blog-categories', 'event-pages', 'member-profiles_p_first-chunk', 'member-profiles_p_author-profile-chunk',
        'booking-services', 'dynamic-jobs_p_95db3e64_3fa4_4a71_9c25_f877bc63a43f_0_5000', 'pricing-plans', 'pages',
      ].map((part) => ({ source: `/${part}-sitemap.xml`, destination: '/sitemap.xml', permanent: true })),
      // Its words come back, newly written, so this one is temporary: Google keeps the address.
      { source: '/psychosis-treatment', destination: '/book-malayali-psychologists', permanent: false },
      // Pages Wix made by itself: they open on koott.in but hold nothing of Koott's, and nothing
      // links to them. No live address is lost: the four about booking go to the therapists,
      // the other five (no permission, sample text, an empty cart) to Home.
      ...['booking-calendar', 'booking-form', 'schedule', 'service-page']
        .map((page) => ({ source: `/${page}`, destination: '/book-malayali-psychologists', permanent: true })),
      ...['members', 'fullscreen-page', 'checkout', 'cart-page', 'paywall']
        .map((page) => ({ source: `/${page}`, destination: '/', permanent: true })),
      // Home itself at a second address: the same page, with Home as its canonical.
      { source: '/s', destination: '/', permanent: true },
      // The form every live role's Apply button opens. Here each role has its own form, and
      // the careers page holds the roles and the general application.
      { source: '/submit-job-application', destination: '/jobs', permanent: true },
      // An author's empty Events tab: the author's page.
      { source: '/members-area/:id/events', destination: '/members-area/:id/profile', permanent: true },
      // A hashtag page lists the posts that carry it. To the tag on the same subject when that
      // tag holds the post; else to the post, when it is the only one. #MentalHealthMatters
      // (and its lower-case twin) lists three posts no one tag holds: left for a decision.
      // Next matches a source in any letter case, so twins could not go to different pages.
      ...Object.entries({
        Mentalhealthhelp: '/blog/tags/mental-health-with-koott',
        psychotherapy: '/blog/tags/psychiatryandpsychotherapy-with-koott',
        sexualhealthmatters: '/blog/tags/sexandsexuality-with-koott',
        counselling: '/post/visiting-a-counselor-vs-psychotherapist',
        psychology: '/post/visiting-a-counselor-vs-psychotherapist',
        seekinghelpisbravery: '/post/visiting-a-counselor-vs-psychotherapist',
        EmotionalEating: '/post/emotional-eating-understanding-your-cravings-and-developing-healthy-habits',
        KeralaPsychiatrist: '/post/emotional-eating-understanding-your-cravings-and-developing-healthy-habits',
        KeralaPsychologist: '/post/emotional-eating-understanding-your-cravings-and-developing-healthy-habits',
        Fivelovelanguages: '/post/five-love-languages',
        MalayaliPsychiatrist: '/post/five-love-languages',
        MalayaliPsychologist: '/post/five-love-languages',
        MalayaliTherapist: '/post/five-love-languages',
        MalayaliCounsellor: '/post/grief-and-loss-a-small-guide',
        therapist: '/post/grief-and-loss-a-small-guide',
        KeralaMentalHealth: '/post/kerala-mental-health',
        WakeUpKerala: '/post/kerala-mental-health',
        feelingdepressed: '/post/celebritiesondepression',
        knowledgeisourright: '/post/needofsexeducationandimpactofnosexeducation',
        LearnFromKoott: '/post/benefits-of-smiling',
        sexualeducation: '/post/sexeducationinkerala',
      }).map(([tag, destination]) => ({ source: `/blog/hashtags/${tag}`, destination, permanent: true })),

      // ----- addresses Google still shows or knows (Search Console, read 22 Dec 2026) that no list of
      // koott.in's own pages had (stories 8.1, 8.2). Roles and therapists of the past are not here:
      // somebody can come back at the same address, so their pages ask koott-b first.
      // Another spelling of a page that is here.
      { source: '/pre-marital-counseling', destination: '/pre-marital-counselling', permanent: true },
      { source: '/online-couple-therapy', destination: '/online-couples-therapy', permanent: true },
      { source: '/autistic-spectrum-destreatment', destination: '/autistic-spectrum-treatment', permanent: true },
      { source: '/abuse-conselling', destination: '/abuse-counselling', permanent: true },
      { source: '/sexual-intercourse-issues', destination: '/sexual-intimacy-issues', permanent: true },
      { source: '/post/feelings-for-ar-coworker', destination: '/post/feelings-for-a-coworker', permanent: true },
      { source: '/post/abandonment-insecurity', destination: '/post/abandonment-anxiety', permanent: true },
      // Hypochondria is the fear of being ill, which that page has as "Health Anxiety".
      { source: '/hypochondriasis-treatment', destination: '/anxiety-treatment', permanent: true },
      { source: '/copy-of-home', destination: '/', permanent: true },
      { source: '/website-landing-page', destination: '/', permanent: true },
      { source: '/team', destination: '/about-us', permanent: true },
      { source: '/book-a-session', destination: '/book-malayali-psychologists', permanent: true },
      ...['koott-psychology-internships', 'koott-mental-health-psychology-internships', 'koott-mental-health-psychology-internship-batch-2025-in-kerala',
        // A role's slug never has a bracket here, so no new role can want this address.
        'jobs/psychology-internship-:kind(\\(remote\\)|%28remote%29)',
      ].map((page) => ({ source: `/${page}`, destination: '/psychology-internships', permanent: true })),
      // What these pages were is not certain. The user looks at them (review item w9-8.2-google-addresses).
      // Koott's post on PTSD still links the first one with the words "Book your session".
      ...['form-registration', 'copy-of-ad-landing-page'].map((page) => ({ source: `/${page}`, destination: '/book-malayali-psychologists', permanent: true })),
      { source: '/copy-of-depression-1', destination: '/depression-treatment', permanent: true },
      ...['blank-2', 'subject-page', 'online-communique'].map((page) => ({ source: `/${page}`, destination: '/', permanent: true })),
      // Tags koott.in no longer has: to the blog's section on the same subject.
      { source: '/blog/tags/neurodiversity-with-koott', destination: '/blog/categories/adhd', permanent: true },
      { source: '/blog/tags/relationships-with-koott', destination: '/blog/categories/relationships', permanent: true },
      { source: '/blog/tags/lifestages-with-koott', destination: '/blog/categories/developmentalpsychology-with-koott', permanent: true },
      { source: '/blog/tags/consciousness-with-koott', destination: '/blog/categories/cognitivepsychology-with-koott', permanent: true },
      { source: '/blog/tags/languageandlinguistics-with-koott', destination: '/blog', permanent: true },
      // Therapists who have a page here, at another address of theirs. koott.in's own titles name them:
      // "Dr. Aswathi Raman", "Sonumol Joseph", "Renima | Malayali Queer Affirmative Therapist". The one
      // of Dr. Raman is what Google shows today, and its "Book" button opens the booking page.
      ...Object.entries({
        'dr-aswathy-raman': 'dr-aswathi-usha-raman',
        'sonumol-joseph': 'sonu-joseph',
        'renima-k-prema': 'renima-k-prema-1',
        'renima-malayali-queer-affirmative': 'renima-k-prema-1',
        'akash-mohan-1': 'akash-mohan',
      }).flatMap(([old, now]) => ['service-page', 'booking-calendar'].map((page) => ({ source: `/${page}/${old}`, destination: `/service-page/${now}`, permanent: true }))),
      { source: '/service-page/pre-divorce-counselling-package', destination: '/divorce-counselling', permanent: true },
      // Wix hands Google each therapist's free times with links of this kind; a visitor who follows one wants to book.
      { source: '/_api/availability-feeds/:path*', destination: '/book-malayali-psychologists', permanent: true },

      // Wix editor leftovers that are still in the sitemap.
      { source: '/copy-of-kerala', destination: '/online-counseling-in-kerala', permanent: true },
      { source: '/copy-of-business', destination: '/business', permanent: true },
      { source: '/copy-of-better-you', destination: '/', permanent: true },

      // ----- admin redesign S1.2: superadmins use the shared pages at /admin
      // /superadmin has no pages of its own left (16.1 K1 moved Finance and
      // Psychologist to their portals). These old URLs only wrapped the /admin
      // pages. They were temporary (307) while the admin was redesigned; under
      // the 18 Dec URL rule (no address stops working, each moved one answers
      // one permanent hop) every one of them is a 308 now (story U1, item 8).
      { source: '/superadmin', destination: '/admin', permanent: true },
      // Before the catch-all below, so the old superadmin link takes one hop.
      { source: '/superadmin/admin/doctors', destination: '/admin/therapists', permanent: true },
      { source: '/superadmin/admin/today', destination: '/admin', permanent: true },
      { source: '/superadmin/admin/timeline', destination: '/admin/users', permanent: true },
      { source: '/superadmin/admin/:path*', destination: '/admin/:path*', permanent: true },
      { source: '/superadmin/blogs/:path*', destination: '/admin/blogs/:path*', permanent: true },
      { source: '/superadmin/tasks', destination: '/admin/tasks', permanent: true },
      // Story 9.2 (Phase 0 merges U4, U5): the superadmin copies of the
      // Assessment pages and Better Parenting lists. Exact paths; the query
      // (?status=, ?open=, ?parentingPage=) passes through.
      { source: '/superadmin/assessments', destination: '/admin/assessments', permanent: true },
      { source: '/superadmin/better-parenting', destination: '/admin/better-parenting', permanent: true },
      // Story 16.1 (K1): /finance and /psychologist are in the staff shell, and
      // superadmins may open both (PORTAL_ROLES), so the superadmin copies, which
      // only re-exported those pages, go. Every path (and the portal home) is
      // one 308 to the portal's own page; the query passes through.
      { source: '/superadmin/finance/:path*', destination: '/finance/:path*', permanent: true },
      { source: '/superadmin/psychologist/:path*', destination: '/psychologist/:path*', permanent: true },

      // ----- admin redesign: pages that moved (Phases 3 and 6). The query is
      // passed through, so old links keep their filters and drawer ids.
      // Today became Home's queue (S3.3).
      { source: '/admin/today', destination: '/admin', permanent: true },
      // The Client timeline moved into the client drawer (S3.2); ?client=<id>
      // is the drawer's own URL key, so /admin/timeline?client=5 opens it.
      // /operations/timeline keeps its page.
      { source: '/admin/timeline', destination: '/admin/users', permanent: true },
      // The hidden Doctors page was removed in Phase 6; Therapists replaces it.
      { source: '/admin/doctors', destination: '/admin/therapists', permanent: true },

      // ----- admin redesign S7.2: the old marketing dashboard's sections are
      // pages now. /marketing/sections?section=<key> (bookmarks, old links)
      // goes to the section's own page; the query (the range) passes through.
      // Same map as sectionPath() in components/admin/marketing/analyticsRange.js.
      // Most specific first: report:realtime before report:<name>.
      ...[
        ['report:realtime', '/marketing/real-time'],
        ['report:(?<report>[a-z0-9-]+)', '/marketing/reports/:report'],
        ['reports', '/marketing/reports'],
        ['ops', '/marketing/bookings'],
        ['pages', '/marketing/pages'],
        ['live', '/marketing/live'],
        ['highlights', '/marketing'],
        ['traffic', '/marketing/traffic'],
      ].map(([value, destination]) => ({
        source: '/marketing/sections',
        has: [{ type: 'query', key: 'section', value }],
        destination,
        permanent: true,
      })),
      { source: '/marketing/sections', destination: '/marketing/reports', permanent: true },
      // Real-time was a report; it has its own page.
      { source: '/marketing/reports/realtime', destination: '/marketing/real-time', permanent: true },
    ];
    // Two addresses: the same rules on the main one, and on the others straight to the final page.
    return routing ? routing.redirects(own) : own;
  },
  // Rewrite analytics requests to bypass ad blockers
  // These proxies make analytics requests appear as first-party requests (bypasses ad blockers)
  async rewrites() {
    // /api/images is not here: a rewrite's target is fixed by the build, and the server that
    // runs must reach the API beside it (src/app/api/images, story 1.3).
    const own = [
      {
        source: '/posthog/:path*',
        destination: 'https://us.i.posthog.com/:path*',
      },
    ];
    return routing ? { beforeFiles: routing.beforeFiles, afterFiles: own, fallback: [] } : own;
  },

  // A production build normally writes to .next, which the dev server is holding
  // open, so building while `npm run dev` runs breaks that server until it is
  // restarted. Set NEXT_DIST_DIR to send a build somewhere else and check it
  // without touching the running one:
  //   $env:NEXT_DIST_DIR = '.next-check'; npm run build
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),

  // The container image only (the Dockerfile sets NEXT_OUTPUT, story 1.3): a server folder
  // with just the packages it uses. Not in every build, because `next start` (the gate, the
  // journeys, the SEO check, the demo) does not support a standalone build. The image runs on
  // a read-only disk, so refreshed pages stay in memory (lib/pagesInMemory), within Next's own
  // 50 MB. Not more: unknown addresses are kept as 404 pages too, and at 256 MB a run of them
  // and a burst of pictures ended a 1 GB container. A page dropped for space is drawn again,
  // because pagesInMemory never serves a built copy of a page with koott-b's data.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' } : {}),
  // Both keep a page without the address of the visitor who made Next draw it (lib/cleanPages).
  cacheHandler: fileURLToPath(new URL(process.env.NEXT_OUTPUT === 'standalone' ? './src/lib/pagesInMemory.js' : './src/lib/cleanPages.js', import.meta.url)),
};

// NEXT_PUBLIC_API_URL is required (AD-7): `next build`, `next dev` and `next start`
// stop here with a message naming it, and with NEXT_PUBLIC_GOOGLE_SIGN_IN set to a word it does
// not have (lib/api/googleSetting). Jest (PHASE_TEST) loads this file too and
// sets its own value per test.
export default function config(phase) {
  if (phase !== PHASE_TEST) {
    assertApiConfig();
    assertGoogleSignInSetting();
    assertMainAgrees(sites, process.env);
    // A platform switched on without its id stays off: say so in the build's log.
    platformWarnings().forEach((line) => console.warn(`[analytics] ${line}`));
  }
  return nextConfig;
}
