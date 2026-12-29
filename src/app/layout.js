import "./globals.css";
import "./motion.css";
// iPhone-only: fields at 16px or more so a tap does not zoom (story 1.5).
import "@/styles/ios-fields.css";
// Smoothed corners in Safari and Firefox (D11.7, components/site/SquircleCorners).
import "@/styles/squircle.css";
import Script from "next/script";
import ConditionalProviders from "@/components/site/ConditionalProviders";
import SquircleCorners from "@/components/site/SquircleCorners";
import LoaderRelease from "@/components/site/LoaderRelease";
import NavPendingHint from "@/components/site/NavPendingHint";
import { PostHogProvider } from "@/components/analytics/PostHogProvider";
import AnalyticsProvider from "@/components/analytics/AnalyticsProvider";
import ConsentBanner from "@/components/analytics/ConsentBanner";
import ProfileOpening from "@/components/features/profile/ProfileOpening";
import ThirdPartyAnalytics from "@/components/analytics/ThirdPartyAnalytics";
import { jsonLdString } from "@/lib/seo";
import { loginEntryScript } from "@/lib/loginEntry";
import { resetLinkScript } from "@/lib/resetLink";
import { fontVariables } from "@/styles/fonts";
import { apiHintScript, apiOrigin, builtSites } from "@/lib/api/config";
import { isGoogleSignInDirect } from "@/lib/api/googleSetting";
import { googleReturnScript } from "@/lib/googleReturn";

const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://www.koott.in"
).replace(/\/+$/, "");

const SITE_TITLE = "Online Counselling in Malayalam | Koott";
const SITE_DESCRIPTION =
  "Struggling with stress, anxiety, relationship issues, or low mood? Talk to experienced Malayali psychologists at Koott. Private online counselling in Malayalam.";

// Search indexing stays off until launch — set NEXT_PUBLIC_ALLOW_INDEXING=true
// on the production deploy (app/robots.js reads the same flag).
const allowIndexing = process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true";

export const metadata = {
  metadataBase: new URL(`${siteUrl}/`),
  title: {
    default: SITE_TITLE,
    template: "%s | Koott"
  },
  description: SITE_DESCRIPTION,
  icons: {
    /* Sized from public/favicon.png (4500px, 605KB — far too heavy to serve as
       a tab icon). The 512 is for Android home screens and PWA installs. */
    icon: [
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/favicon-180.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    type: "website",
    siteName: "Koott",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "Koott",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [`${siteUrl}/og-image.jpg`],
  },
  robots: {
    index: allowIndexing,
    follow: allowIndexing,
    googleBot: {
      index: allowIndexing,
      follow: allowIndexing,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  // No canonical here: a page without its own would inherit Home's and tell
  // search engines it is a copy of Home (UX-07). Each page sets its own
  // (lib/seo buildMetadata, or `alternates.canonical` in its metadata).
};

// Pinch zoom stays on (story 1.1, WCAG 1.4.4): no zoom cap or zoom lock here.
// D4.1 (B1): on Android Chrome the on-screen keyboard shrinks the page, so bars
// pinned to the bottom (booking's Continue / Pay, sheet footers) sit above it.
// iOS Safari ignores this; lib/useKeyboardInset covers it there.
export const viewport = {
  width: 'device-width',
  initialScale: 1,
  interactiveWidget: 'resizes-content',
};

export default async function RootLayout({ children }) {
  return (
    /* The inline script below marks <html> with `splash-done` (or `no-loader`)
       before React hydrates, which React would otherwise report as attributes
       that differ from the server's. */
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* First of all: the secret in the link of the password email leaves the address
            before anything can read it (story 5.10, lib/resetLink). */}
        <script dangerouslySetInnerHTML={{ __html: resetLinkScript() }} />
        {/* Google's answer leaves the address of its return pages in the same way (story 4.1, lib/googleReturn). */}
        <script dangerouslySetInnerHTML={{ __html: googleReturnScript(isGoogleSignInDirect()) }} />
        {/* A sign-in link (?login=1) opened as the first Koott page in the tab goes
            to the full-page login before anything paints (story 3.4, lib/loginEntry). */}
        <script dangerouslySetInnerHTML={{ __html: loginEntryScript() }} />
        {/* Favicon */}
        <link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32" />
        <link rel="apple-touch-icon" href="/favicon-180.png" sizes="180x180" />
        {/* DNS Prefetch and Preconnect for faster API connections (especially for international users) */}
        {builtSites().length
          ? <script dangerouslySetInnerHTML={{ __html: apiHintScript() }} />
          : <link rel="dns-prefetch" href={apiOrigin()} />}
        {builtSites().length ? null : <link rel="preconnect" href={apiOrigin()} crossOrigin="anonymous" />}
        {/* No hint for Google or YouTube: it would open a connection before the visitor's cookie
            choice (story 6.1), or before they go to play a video (6.2) */}
        {/* Clarity and PostHog preconnect removed - using proxies (/clarity/* and /posthog/*) which don't need preconnect */}
        {/* Fonts: self-hosted by next/font (src/styles/fonts.js), so there is no
            fonts.googleapis.com request here. */}
        {/* Preload logo for instant loading screen display */}
        <link rel="preload" as="image" href="/design/logo/clover.svg" type="image/svg+xml" />
        {/* CRITICAL: Script to manage loader - runs only on client side to prevent hydration mismatch */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                // Only run on client side (not during SSR)
                if (typeof window === 'undefined') return;
                
                const LOADER_ID = 'initial-loader';
                /* The preloader belongs to arriving at Koott, not to moving around
                   inside it. It plays once per browser session: every visit after
                   the first marks <html> before anything paints, so there is no
                   flash of it on a second page. */
                var SPLASH_KEY = 'koott_splash_seen';
                /* Only the home page has a preloader. Every other page renders
                   straight away and shows skeletons while its data loads, so the
                   loader is switched off before anything paints (html.no-loader). */
                /* A sign-in link opened as the first Koott page is on its way to
                   /login (lib/loginEntry, the script above): no preloader for it. */
                var onHome = location.pathname === '/' && !window.__koottToLogin;
                var firstVisit = onHome;
                if (onHome) {
                  try { firstVisit = sessionStorage.getItem(SPLASH_KEY) !== '1'; } catch (e) { /* private mode */ }
                } else {
                  document.documentElement.classList.add('no-loader');
                }
                if (!firstVisit) {
                  document.documentElement.classList.add('splash-done');
                } else {
                  try { sessionStorage.setItem(SPLASH_KEY, '1'); } catch (e) { /* private mode */ }
                }
                // This runs in <head>, before <body> and the loader exist — both are
                // looked up again when the loader is hidden.
                let body = document.body;
                let loader = document.getElementById(LOADER_ID);
                // The white loader has no minimum (UX-22, story 14.1). The preloader
                // on the first Home visit keeps a short one (MIN_DISPLAY_TIME, below).
                
                // Show loader immediately on every page load/refresh with smooth fade in
                function showLoader() {
                  if (loader && body && body.classList) {
                    // Reset opacity to 0 first for smooth fade in
                    loader.style.opacity = '0';
                    loader.style.visibility = 'visible';
                    loader.style.pointerEvents = 'auto';
                    body.classList.remove('loaded');
                    // Trigger fade in by setting opacity to 1 after a brief moment
                    requestAnimationFrame(() => {
                      if (loader) {
                      loader.style.opacity = '1';
                      }
                    });
                  }
                }
                
                // Function to hide loader with smooth fade out
                function hideLoader() {
                  body = document.body;
                  loader = document.getElementById(LOADER_ID);
                  // The 'loaded' class fades the loader out (CSS, 300 ms). No inline
                  // styles: they'd differ from the server HTML and trip hydration.
                  if (body && body.classList) {
                    // On the next turn, as before 14.1 (0 ms: nothing a visitor can see),
                    // so the class lands after the current task on every load; the gate's
                    // settle (fake clock) then always draws the same frame.
                    setTimeout(function() { body.classList.add('loaded'); }, 0);
                  } else {
                    // Still in <head>: the body isn't there yet, so try again on the next turn.
                    setTimeout(hideLoader, 0);
                  }
                }
                
                // Show loader immediately
                showLoader();

                /* Arriving on the home page, the preloader stays until the therapist
                   list has come back and been drawn: Home fires 'koott:ready' (and
                   sets window.__koottReady) once it has. Capped at 8 s, so a slow or
                   failed API never keeps anyone on the splash; Home then shows its
                   own loading or error note. Later pages in the session don't wait. */
                var HOLD = firstVisit && location.pathname === '/';
                window.__koottSplashHold = HOLD;
                if (HOLD) {
                  /* The order is fixed (D9.1, 19 Dec): the faded logo is on screen, the
                     full-colour logo wipes in left to right (WIPE_MS), holds (HOLD_MS),
                     and only then does the curtain lift, once Home is ready too.
                     Before, the wipe was a CSS animation that started with the first
                     style pass, whether or not its SVGs had loaded, and the lift waited
                     only for Home plus 1200 ms from the navigation start, so on a slow
                     or busy load the wipe ran unseen, or was cut off by the lift.
                     Now the wipe starts only once its four images are decoded and a
                     frame has painted them (html.kl-wipe, CSS below), and the lift
                     waits for the wipe's own end. */
                  var MIN_DISPLAY_TIME = 1200;
                  var WIPE_MS = 1400;
                  var HOLD_MS = 300;
                  /* Never trapped: past this (from the navigation start) the splash
                     lifts whatever the wipe or the page are doing. */
                  var SAFETY_CAP_MS = 8000;
                  var released = false;
                  var pageReady = false;
                  var wipeDone = false;
                  var now = function() { try { return performance.now(); } catch (e) { return 0; } };
                  var mark = function(name) { try { performance.mark(name); } catch (e) { /* old browser */ } };
                  var release = function(force) {
                    if (released) return;
                    if (force !== true) {
                      if (!pageReady || !wipeDone) return;
                      var t = now();
                      if (t < MIN_DISPLAY_TIME) { setTimeout(release, MIN_DISPLAY_TIME - t); return; }
                    }
                    released = true;
                    mark('koott-splash-release');
                    hideLoader();
                  };
                  var finishWipe = function() {
                    if (wipeDone) return;
                    mark('koott-splash-wipe-end');
                    setTimeout(function() { wipeDone = true; release(); }, HOLD_MS);
                  };
                  var reduce = false;
                  try { reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* old browser */ }
                  /* Start the wipe once the splash's images are decoded (at most
                     1.5 s each, a broken image never blocks it) and a frame has
                     painted the faded logo: two frames after the decode. */
                  var startWipe = function() {
                    var splash = document.getElementById('koott-splash');
                    if (!splash) { setTimeout(startWipe, 16); return; }
                    var full = splash.querySelector('.kl-logo-full');
                    var imgs = splash.querySelectorAll('.kl-mark img');
                    var waits = [];
                    for (var i = 0; i < imgs.length; i += 1) {
                      var img = imgs[i];
                      waits.push(Promise.race([
                        img.decode ? img.decode().catch(function() {}) : Promise.resolve(),
                        new Promise(function(r) { setTimeout(r, 1500); }),
                      ]));
                    }
                    Promise.all(waits).then(function() {
                      requestAnimationFrame(function() { requestAnimationFrame(function() {
                        mark('koott-splash-wipe-start');
                        if (reduce || !full) { finishWipe(); return; }
                        full.addEventListener('animationend', finishWipe, { once: true });
                        document.documentElement.classList.add('kl-wipe');
                        /* If animationend never comes (a hidden tab), the clock ends it. */
                        setTimeout(finishWipe, WIPE_MS + 600);
                      }); });
                    });
                  };
                  startWipe();
                  var onReady = function() { pageReady = true; release(); };
                  if (window.__koottReady) onReady();
                  window.addEventListener('koott:ready', onReady, { once: true });
                  setTimeout(function() { release(true); }, SAFETY_CAP_MS);
                  window.addEventListener('pageshow', function(event) {
                    if (event.persisted) release(true);
                  });
                } else
                // Hide as soon as the page's HTML is ready — the server-rendered content
                // is already there. (Waiting for window 'load' held the loader until every
                // image and font had downloaded.)
                if (document.readyState === 'loading') {
                  document.addEventListener('DOMContentLoaded', hideLoader, { once: true });
                  // Fallback in case DOMContentLoaded never reaches us
                  setTimeout(function() {
                    if (body && body.classList && !body.classList.contains('loaded')) {
                      hideLoader();
                    }
                  }, 3000);
                } else {
                  hideLoader();
                }

                // Back/forward from the browser cache is instant — never show the loader there.
                window.addEventListener('pageshow', function(event) {
                  if (event.persisted && document.body) {
                    document.body.classList.add('loaded');
                  }
                });
              })();
            `,
          }}
        />
        <style
          dangerouslySetInnerHTML={{
            __html: `
            /* Critical CSS for immediate mobile styling */
            @media (max-width: 767px) {
              .hero-title, .hero-description {
                text-align: center !important;
              }
              .hero-title {
                line-height: 0.95 !important;
              }
            }
            /* Instant loading screen - renders with HTML, no hydration needed */
            /* CRITICAL: Loader is position:fixed overlay - NEVER affects layout flow */
            /* Content renders immediately for FCP/LCP metrics */
            body:not(.loaded) {
              overflow: hidden !important;
            }
            /* Prevent interaction during initial load, but allow rendering */
            body:not(.loaded) > *:not(#initial-loader) {
              pointer-events: none !important;
            }
            body.loaded > *:not(#initial-loader) {
              pointer-events: auto !important;
            }
            /* Prevent layout shifts during font loading */
            body {
              font-display: swap;
            }
            /* Reserve space for images to prevent CLS */
            img {
              max-width: 100%;
              height: auto;
            }
            img[width][height] {
              aspect-ratio: attr(width) / attr(height);
            }
            /* Loader must be visible and on top */
            #initial-loader {
              position: fixed !important;
              inset: 0 !important;
              width: 100% !important;
              height: 100% !important;
              background: #ffffff !important;
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
              z-index: 999999 !important;
              font-family: Arial, Helvetica, sans-serif !important;
              overflow: hidden !important;
              margin: 0 !important;
              padding: 0 !important;
              transition: opacity 150ms ease-in-out !important;
              pointer-events: auto !important;
              opacity: 1 !important;
              visibility: visible !important;
            }
            /* Pages other than home: no loader at all (see the script above). */
            html.no-loader #initial-loader { display: none !important; }
            html.no-loader body:not(.loaded) { overflow: visible !important; }
            html.no-loader body:not(.loaded) > *:not(#initial-loader) { pointer-events: auto !important; }
            body.loaded #initial-loader {
              opacity: 0 !important;
              pointer-events: none !important;
              visibility: hidden !important;
              transition: opacity 300ms ease-out !important;
            }
            /* ── the loader these pages share (unchanged) ── */
             #initial-loader .loading-logo {
              /* The new clover (PL3, 18 Dec), the brand mark of the logo. */
              width: 180px;
              height: 180px;
              margin: 0 auto;
              background-image: url('/design/logo/clover.svg');
              background-size: contain;
              background-repeat: no-repeat;
              background-position: center;
              animation: pulseScale 2s ease-in-out infinite;
            }
            @keyframes pulseScale {
              0% { transform: scale(1); opacity: 0.9; }
              50% { transform: scale(1.05); opacity: 1; }
              100% { transform: scale(1); opacity: 0.9; }
            }
            @media (max-width: 767px) {
              #initial-loader .loading-logo {
                width: 128px !important;
                height: 128px !important;
              }
            }

            /* ── the preloader (Figma 7858:79899 → 10285:33123, PL1–PL3 18 Dec) ──
               Over the loader, on the first visit of a session only. */
            html.splash-done #koott-splash { display: none !important; }
            #koott-splash {
              position: fixed;
              inset: 0;
              z-index: 1000000;
              /* Cream, the bottom third darkening (Figma: from 66.7%). */
              background: linear-gradient(to bottom, var(--k-warm-surface) 66.721%, var(--k-warm-splash-end));
              overflow: hidden;
              transform: translate3d(0, 0, 0);
              will-change: transform;
            }
            /* The new logo, clover + wordmark, a little above the middle (Figma:
               centred at 50% − 28px). */
            #koott-splash .kl-mark {
              position: absolute;
              left: 50%;
              top: calc(50% - 28.02px);
              width: 131.686px;   /* 36.295 + 9.622 gap + 85.769 */
              height: 36.306px;
              margin: -18.153px 0 0 -65.843px;
            }
            #koott-splash .kl-logo {
              position: absolute;
              inset: 0;
              display: flex;
              align-items: center;
              gap: 9.622px;
            }
            #koott-splash .kl-logo img { display: block; max-width: none; flex: none; }
            /* The fill: a straight left-to-right wipe of the full-colour logo over
               the faded one (PL1). clip-path only, so the compositor runs it and the
               page loading underneath can't make it stutter. */
            #koott-splash .kl-logo-full {
              clip-path: inset(0 100% 0 0);
              will-change: clip-path;
            }
            /* Started by the script above once the logo is painted (D9.1). */
            html.kl-wipe #koott-splash .kl-logo-full {
              animation: klWipe 1400ms cubic-bezier(.65,0,.35,1) forwards;
            }
            @keyframes klWipe {
              from { clip-path: inset(0 100% 0 0); }
              to   { clip-path: inset(0 0 0 0); }
            }
            /* Fills the splash, so the badge keeps its place in the panel. */
            #koott-splash .kl-badge-wrap { position: absolute; inset: 0; pointer-events: none; }
            #koott-splash .kl-badge {
              position: absolute;
              left: 50%;
              bottom: 60px;
              width: 102px;
              margin-left: -51px;
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 5px;
              /* There from the first frame; only a short settle, no wait. */
              animation: klFade 350ms ease-out both;
            }
            @keyframes klFade { from { opacity: 0; transform: translate3d(0, 6px, 0); } to { opacity: 1; transform: none; } }
            #koott-splash .kl-badge-i {
              display: flex;
              align-items: center;
              justify-content: center;
              width: 40px;
              height: 40px;
              border-radius: 9999px;
              /* Figma's xs shadow (1–4% ink) at 40% is not visible: left out. */
              opacity: .4;
            }
            #koott-splash .kl-badge-i img { display: block; max-width: none; }
            #koott-splash .kl-badge-t {
              font-family: var(--font-figtree, 'Figtree'), ui-sans-serif, system-ui, sans-serif;
              font-size: 14px;
              font-weight: 600;
              line-height: 18px;
              text-align: center;
              color: var(--k-warm-neutral-400);
            }
            /* The outro, after Swish (justswish.in): the whole cream panel lifts
               away like a curtain (PL2) — quick off the mark, then a long, soft
               deceleration into the top edge — and the page is simply there
               underneath, already in place. The logo and the badge leave with it
               (D9, 19 Dec): they have no outro of their own and ride up inside the
               panel, so they start on the same frame, take the same 1100 ms on the
               same curve and are gone together. (Before, they faded out in 320 ms
               first and the panel followed 180 ms later, so the logo vanished on
               its own.) Figma's preloader frames (7858:79899, 10285:33123) show the
               wipe's two ends only, no outro. Transform only, so the compositor
               runs it while the page finishes hydrating. The curve and length are
               bookedCurtain.js's (motion.css). */
            body.loaded #koott-splash {
              transform: translate3d(0, -100%, 0);
              pointer-events: none;
              visibility: hidden;
              transition:
                transform 1100ms cubic-bezier(.76, 0, .18, 1),
                visibility 0s linear 1100ms;
            }
            /* The white loader under the splash must not show through as the panel
               lifts: on a first visit it goes at once, the splash does the reveal. */
            html:not(.splash-done):not(.no-loader) body.loaded #initial-loader {
              transition: none !important;
            }
            @media (prefers-reduced-motion: reduce) {
              #koott-splash .kl-logo-full, html.kl-wipe #koott-splash .kl-logo-full { animation: none; clip-path: none; }
              #koott-splash .kl-badge { animation: none; }
              body.loaded #koott-splash {
                transform: none; opacity: 0;
                transition: opacity 300ms ease-out, visibility 0s linear 300ms;
              }
            }
          `,
          }}
        />
        {/* Organization / MedicalBusiness structured data for Google */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: jsonLdString({
              "@context": "https://schema.org",
              "@type": "MedicalBusiness",
              name: "Koott",
              description: SITE_DESCRIPTION,
              url: siteUrl,
              logo: {
                "@type": "ImageObject",
                "url": `${siteUrl}/logo.png`,
                "width": 1200,
                "height": 400
              },
              image: `${siteUrl}/logo.png`,
              telephone: "+91 95390 07766",
              email: "hello@koott.in",
              address: {
                "@type": "PostalAddress",
                addressCountry: "IN",
              },
              medicalSpecialty: [
                "Psychology",
                "Counselling",
                "Psychotherapy",
              ],
              availableLanguage: ["Malayalam", "English"],
              serviceType: "Online Therapy",
              areaServed: "Worldwide",
            }),
          }}
        />
      </head>
      <body className="antialiased bg-gray-50" suppressHydrationWarning>
        {/* INSTANT - Server-rendered loader (appears at 0ms, no hydration needed) */}
        {/* Position:fixed overlay - NEVER affects layout flow, prevents CLS */}
        {/* The white loader under Home's preloader: the inline script above
            shows it over Home's first paint only and switches it off (html.no-loader)
            on every other page, which show their own skeletons. */}
        <div id="initial-loader">
          <div className="loading-logo"></div>
        </div>
        {/* The preloader (Figma 7858:79899 → 10285:33123, PL1–PL3 18 Dec), over the
            top of it: on cream, the full-colour clover + wordmark wipe in left to
            right over the faded logo, then the panel lifts like a curtain. Shown
            once per browser session — the script above adds `splash-done` to
            <html> on every visit after the first, which keeps this out of the
            page entirely, so moving between pages never brings it back. */}
        <div id="koott-splash">
          <div className="kl-mark" role="img" aria-label="Koott">
            <span className="kl-logo kl-logo-faded">
              <img src="/design/preloader/clover-faded.svg" alt="" width={36.295} height={36.306} style={{ width: 36.295, height: 36.306 }} />
              <img src="/design/preloader/wordmark-faded.svg" alt="" width={85.769} height={24.974} style={{ width: 85.769, height: 24.974 }} />
            </span>
            <span className="kl-logo kl-logo-full">
              <img src="/design/logo/clover.svg" alt="" width={36.295} height={36.306} style={{ width: 36.295, height: 36.306 }} />
              <img src="/design/logo/wordmark.svg" alt="" width={85.769} height={24.974} style={{ width: 85.769, height: 24.974 }} />
            </span>
          </div>
          <div className="kl-badge-wrap" aria-hidden="true">
            <div className="kl-badge">
              <span className="kl-badge-i">
                <img src="/design/preloader/badge-award.svg" alt="" width={17.459} height={20.433} style={{ width: 17.459, height: 20.433 }} />
              </span>
              <span className="kl-badge-t">India&rsquo;s trusted<br />Therapy App</span>
            </div>
          </div>
        </div>
        {/* No page-wide <Suspense> here: it made every notFound() page stream a
            200. PostHogProvider keeps its own small boundary for useSearchParams. */}
        {/* No ErrorBoundary here (story 2.1, requirement 16): a route's frame and
            content are caught by its segment's error.js (app/error.js at the
            top), and global-error.js catches these providers. */}
        {/* The cookie banner comes first, so Tab meets it before the page, and stays outside the
            providers, which are drawn anew between Home and other pages. */}
        <ConsentBanner />
        {/* The sheet a therapist's profile opens in, kept while the page changes under it. */}
        <ProfileOpening />
        <PostHogProvider>
          <ConditionalProviders>
            {/* No site frame here (story 2.1): each route wears its own through
                PageShell in its page or segment layout; staff portals wear none. */}
            {children}
            <AnalyticsProvider />
            <SquircleCorners />
            <LoaderRelease />
            {/* D11.14: the top bar a page move shows while the next page loads. */}
            <NavPendingHint />
          </ConditionalProviders>
        </PostHogProvider>
        {/* GA4: consent-gated, redacted URLs (components/analytics/ThirdPartyAnalytics) */}
        <ThirdPartyAnalytics />
      </body>
    </html>
  );
}
