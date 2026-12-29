// EX-1 screenshot gate: each reference page's content area (everything between
// the site header and footer, including the phone BackBar a page draws itself)
// at the seven EX-1 widths, against the committed baseline, zero pixels allowed.
// A failing test is named "<page> @ <width>px"; Playwright saves the expected,
// actual and diff images under test-results/gate/.
//
// Each page lists its route, whether it needs the signed-in fixture client, and
// `ready`: an element only the loaded page draws (fixture data, not a skeleton).
// That element also says which branch of <body> is the content area
// (capture.mjs). `capture` narrows the shot further. The login sheet has its own
// block below (story 3.4: it opens from Home's Log in, in its own scope on <body>).

import { expect, test } from '@playwright/test';
import { THERAPIST_SLUG } from '../support/mock/fixtures/therapists.mjs';
import { LOGIN_CODE, LOGIN_PHONE } from '../support/mock/fixtures/auth.mjs';
import { EVENT_SLUGS, REGISTERED } from '../support/mock/fixtures/events.mjs';
import {
  CANCELLED_SESSION_ID, OPEN_REFUND_ID, RATE_SESSION_ID, REFUND_ID, SESSION_ID, SINGLE_SESSION_ID,
  clientPaymentsEveryBadge, clientProfileAbroad, clientRefundsCouponNoMethod, clientSessionsWithNote, clientSessionsWithNoShow, followUpSuggestion, sessionById, sessionToRate,
} from '../support/mock/fixtures/client.mjs';
import { WIDTHS, advance, contentArea, menuOpen, openForCapture, platformScreenshotOptions, ringMaskedOptions, settle } from './capture.mjs';

/**
 * Wait for the page's `ready` element. React reveals a streamed page (one with a
 * loading.js, as the therapist profile has) on a short timer; under the paused
 * fake clock a slow server answer under load leaves the fallback ("Loading
 * profile") up until the clock moves, so the clock moves in 500 ms steps until
 * the page is in. Only the profile's shots use it (`streamed`): every other
 * page waits as before, so their timing is unchanged.
 */
async function waitForPage(page, anchor) {
  await expect.poll(async () => {
    if (await anchor.first().isVisible()) return true;
    await advance(page, 500);
    return anchor.first().isVisible();
  }, { timeout: 60_000 }).toBe(true);
}

const PAGES = [
  { id: 'home', name: 'Home', path: '/', ready: (p) => p.getByText('Meera Nair', { exact: true }) },
  // rasterThreshold: a gate exception (follow-up to 3.2), see rasterNoise below.
  { id: 'therapist-profile', name: 'Therapist profile', path: `/service-page/${THERAPIST_SLUG}`, streamed: true, rasterThreshold: { 390: 0.015, 768: 0.008, 900: 0.008, 1024: 0.008, 1100: 0.008, 1280: 0.008, 1400: 0.008 }, ready: (p) => p.getByRole('heading', { name: 'Meera Nair' }) },
  { id: 'booking', name: 'Booking', path: `/book/${THERAPIST_SLUG}`, client: true, ready: (p) => p.getByText('Meera Nair') },
  { id: 'account', name: 'Account', path: '/profile', client: true, ready: (p) => p.getByRole('heading', { level: 1, name: 'Asha Menon' }) },
  { id: 'my-sessions', name: 'My sessions', path: '/profile/sessions', client: true, ready: (p) => p.getByText('Meera Nair') },
  { id: 'session-details', name: 'Session details', path: `/profile/sessions/${SESSION_ID}`, client: true, ready: (p) => p.getByText('Meera Nair') },
  { id: 'payments', name: 'Payments', path: '/profile/payments', client: true, ready: (p) => p.getByText('₹8,100') },
  { id: 'refunds', name: 'Refunds', path: '/profile/refunds', client: true, ready: (p) => p.getByText('₹1,200') },
  { id: 'refund-details', name: 'Refund details', path: `/profile/refunds/${REFUND_ID}`, client: true, ready: (p) => p.getByRole('heading', { name: 'Refund completed' }) },
  { id: 'ad-landing', name: 'Ad landing', path: '/lp/anxiety-treatment', ready: (p) => p.getByText('Meera Nair') },
  { id: 'concern-page', name: 'Concern page', path: '/conditions/anxiety', ready: (p) => p.getByRole('heading', { level: 1 }) },
  // Story 3.10: Online therapy v2 (Figma 10312:9165), new at this URL.
  { id: 'online-therapy', name: 'Online therapy', path: '/ad-malayalipsychologist', ready: (p) => p.getByText('Meera Nair', { exact: true }) },
];

/**
 * Gate exception, one shot on both platforms: Therapist profile @ 390 (follow-up
 * to 3.2; Linux since d24192a, macOS since the 17 Dec rework).
 * The fixed book bar is its own composited layer ("overlaps other composited
 * content"). Chromium rasters the anti-aliased left edge of its "Book session"
 * pill and the bolt icon beside "Today, 10:25 AM" in one of several ways,
 * depending on which parts of that layer's left raster tile (x < 256) were
 * re-rastered before the capture. Each way is up to 7 levels in one channel on
 * 11 to 32 edge pixels; the layout, the clock and the data are the same in every
 * run (no animation is running, the backdrop blur computes to none, an opaque
 * bar still varies, a longer wait does not help). On macOS it shows only under
 * load (6 of 48 with 12 workers: the same 12 px and 32 px variants, x 148-244,
 * y 789-820, at most 6 levels; 0 of 20 with 4 workers). A per-pixel `threshold`
 * of 0.015 (YIQ; the widest variant seen needs 0.0104) takes these and still
 * fails any change of more than about 4 levels of brightness anywhere in the
 * shot; maxDiffPixels stays 0 and nothing is masked. Every other shot keeps 0.
 *
 * Two more shots at 390 have two drawings each, 1 or 2 of 256 steps apart, seen on GitHub on
 * 26 December and again in its browser image (30 openings each): Media on Videos (the letters of
 * the same Book bar) and Events (one card's rounded corner). Waiting for animations or longer
 * does not settle them, and painting everything anew gives Events the other drawing. 0.008 takes
 * a difference of 2 steps; 3 steps fail.
 *
 * The same 0.008 for Therapist profile from 768 and Media on Videos at 768 and 900 (29 December):
 * without the photo's flight (00d2094d) the photo has no view-transition-name, and Chromium draws
 * its round edge at most 2 steps apart on 39 to 180 pixels. Nothing moved or changed size.
 */
function rasterNoise(pg, width) {
  const t = pg.rasterThreshold && pg.rasterThreshold[width];
  return t ? { threshold: t } : {};
}

for (const pg of PAGES) {
  test.describe(pg.name, () => {
    for (const width of WIDTHS) {
      test(`${pg.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: pg.path, width, client: pg.client, appOrigin: baseURL });
        const anchor = pg.ready(page);
        if (pg.streamed) await waitForPage(page, anchor);
        else await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        const root = await contentArea(page, anchor);
        const target = pg.capture ? pg.capture(page) : root;
        // Every call the page made has a fixture answer: a 404 from the mock would
        // mean the page is drawing an error or empty state the baseline didn't see.
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        // The report-only CSP (story 10.2) would have blocked nothing on this page.
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        // Linux masks the cards' concern-chip marquee (see platformScreenshotOptions).
        await expect(target).toHaveScreenshot(`${pg.id}-${width}.png`, { ...platformScreenshotOptions(page), ...rasterNoise(pg, width) });
      });
    }
  });
}

/* Home states the 84 shots above don't take (story 3.1, requirement 1; story 3.15
   replaced the category tab with the 12 Dec states). Each opens Home as above,
   does one thing, lets the fake clock run, then captures.
     FAQ            the second question open (the first is open on load, so it is
                    already in the Home shots): the toggle state
     follow-up      the signed-in client's follow-up sheet (FollowUpSheet), the sheet only
   Story 3.15 (Figma 7858:80302, 8036:30214, 10255:22017, 10214:11203, 10213:7218):
     sticky         scrolled into the list, then a little back up: the fixed bar,
                    the search and the chips (the screen)
     compact        scrolled into the list: the fixed bar and the search with the
                    round filter button (the screen)
     tooltip        the first card's Language tile open (the card)
     sheet empty    the Concerns chip's sheet, nothing ticked (the screen; D5.1:
                    the pane once called Expertise, opened from Concerns)
     sheet picked   two Concerns rows ticked in the draft, not applied (the screen)
     filtered       Anxiety disorders applied: the narrowed list and "Concerns · 1"
   Every shot with a card in view masks the portrait ring (ringMaskedOptions: a
   known flake, fix held); the follow-up sheet has none in view. */
const toTop = async (page) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await advance(page);
};
/** Scroll to y and let the page's scroll handler (one frame) and the bar settle.
    The browser sends its own scroll event on its next real frame, which can land
    after the fake clock has moved; sending one now makes the frame run in advance(). */
const scrollToY = async (page, y) => {
  await page.evaluate((to) => { window.scrollTo(0, to); window.dispatchEvent(new Event('scroll')); }, y);
  await advance(page, 500);
};
/** The finder's top, in page px (the fixed bar shows past it). D9.3: the search is
    a pill (a button) that opens the search overlay. */
const finderTop = (page) => page.locator('[data-search-trigger]').first()
  .evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
const openConcerns = async (p) => {
  await p.getByRole('group', { name: 'Filters' }).first().getByRole('button', { name: 'Concerns' }).click();
  await p.getByRole('dialog', { name: 'Filters' }).waitFor({ state: 'visible' });
  await advance(p);
};
const HOME_STATES = [
  {
    id: 'home-faq-second-open',
    name: 'Home · FAQ second question open',
    maskRing: true,
    act: async (p) => {
      // D2.4's FAQ shows one category at a time (General first); its second question.
      await p.getByRole('button', { name: 'Who are the psychologists on Koott?' }).click();
      await toTop(p);
    },
  },
  {
    id: 'home-sticky-chips',
    name: 'Home · sticky search and chips',
    maskRing: true,
    maskMarquee: true,
    act: async (p) => {
      const top = await finderTop(p);
      await scrollToY(p, top + 900);
      await scrollToY(p, top + 700);
    },
    capture: (p) => p,
  },
  {
    id: 'home-compact-bar',
    name: 'Home · compact bar',
    maskRing: true,
    maskMarquee: true,
    act: async (p) => {
      const top = await finderTop(p);
      await scrollToY(p, top + 700);
    },
    capture: (p) => p,
  },
  {
    id: 'home-language-tooltip',
    name: 'Home · language tooltip open',
    maskRing: true,
    act: async (p) => {
      await p.getByRole('button', { name: /^Language: / }).first().click();
      await advance(p);
    },
    capture: (p) => p.locator('[data-therapist-card]').first(),
  },
  {
    id: 'home-filter-sheet-empty',
    name: 'Home · filter sheet, nothing ticked',
    maskRing: true,
    act: openConcerns,
    capture: (p) => p,
  },
  {
    id: 'home-filter-sheet-selected',
    name: 'Home · filter sheet, two ticked',
    maskRing: true,
    act: async (p) => {
      await openConcerns(p);
      const sheet = p.getByRole('dialog', { name: 'Filters' });
      await sheet.locator('label', { hasText: 'Anxiety disorders' }).click();
      await sheet.locator('label', { hasText: 'Depressive disorders' }).click();
      await advance(p);
    },
    capture: (p) => p,
  },
  {
    id: 'home-filter-applied',
    name: 'Home · Concerns filter applied',
    maskRing: true,
    act: async (p) => {
      await openConcerns(p);
      const sheet = p.getByRole('dialog', { name: 'Filters' });
      await sheet.locator('label', { hasText: 'Anxiety disorders' }).click();
      await sheet.getByRole('button', { name: 'Apply Filter' }).click();
      await sheet.waitFor({ state: 'hidden' });
      await toTop(p);
    },
  },
  {
    id: 'home-follow-up-sheet',
    name: 'Home · follow-up sheet',
    client: true,
    overrides: { 'GET /clients/follow-up': followUpSuggestion },
    act: async (p) => {
      await p.getByRole('dialog').getByRole('button', { name: 'Book another therapist' }).waitFor({ state: 'visible' });
      await advance(p);
    },
    // The sheet itself (the one div in the dialog that takes focus), not the veil over the page.
    capture: (p) => p.getByRole('dialog').locator('div[tabindex="-1"]'),
  },
];

test.describe('Home states', () => {
  for (const st of HOME_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/', width, client: st.client, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByText('Meera Nair', { exact: true });
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        const opts = st.maskRing ? ringMaskedOptions(page) : platformScreenshotOptions(page);
        // The scrolled states mask the concern row on every platform: the cards
        // come into view mid-scroll, and where the marquee stops depends on when
        // the browser reports them visible, which the fake clock does not control.
        if (st.maskMarquee) opts.mask = [...(opts.mask || []), page.locator('[data-marquee]')];
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, opts);
      });
    }
  }
});

/* Ad landing states the 7 Ad landing shots don't take (story 3.10, requirement 1).
   Recorded from the code as it was before /lp moved onto shared parts (Landing2
   and its injected LANDING2_CSS), so the move is checked in these states too.
     second slug  /lp/marital-counseling: another condition's copy, three plans
                  (two "Also available" rows) and a higher starting price
     FAQ          the first question open (every question is closed on load)
     learn        "How therapy helps" open (the first item is open on load, so it
                  is already in the Ad landing shots): the accordion's toggle state
   Each masks the cards' portrait ring (ringMaskedOptions: a known flake, fix held).
   The FAQ and learn states open their item without scrolling or moving the mouse. */
const AD_LANDING_STATES = [
  { id: 'ad-landing-second-slug', name: 'Ad landing · second condition', path: '/lp/marital-counseling' },
  {
    id: 'ad-landing-faq-open',
    name: 'Ad landing · first FAQ question open',
    act: async (p) => {
      // Opened in place: a real click would scroll the page down (the cards go off
      // screen and pause their marquee) and leave the mouse hovering, and where the
      // marquee then stops is not under the fake clock (a 47 px flake at 1100).
      await p.getByRole('button', { name: 'How do I know if I need professional help for my anxiety?' }).evaluate((el) => el.click());
      await advance(p);
    },
  },
  {
    id: 'ad-landing-learn-second-open',
    name: 'Ad landing · How therapy helps open',
    act: async (p) => {
      // Opened in place: a real click would scroll the page down (the cards go off
      // screen and pause their marquee) and leave the mouse hovering, and where the
      // marquee then stops is not under the fake clock (a 47 px flake at 1100).
      await p.getByRole('button', { name: 'How therapy helps' }).evaluate((el) => el.click());
      await advance(p);
    },
  },
];

test.describe('Ad landing states', () => {
  for (const st of AD_LANDING_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: st.path || '/lp/anxiety-treatment', width, appOrigin: baseURL });
        const anchor = page.getByText('Meera Nair');
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        if (st.act) await st.act(page);
        const root = await contentArea(page, anchor);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(root).toHaveScreenshot(`${st.id}-${width}.png`, ringMaskedOptions(page));
      });
    }
  }
});

/* Online therapy v2 states the 7 Online therapy shots don't take (story 3.10,
   requirement 1; Figma 10312:9165). The page opens on the Anxiety topic and the
   "Getting started" questions with the first one open.
     topic   the "Low mood" chip picked: the row brings its card into view, the
             chip and the dots follow
     FAQ     the "Your therapist" and "Cost" tabs, each with its first question open
   Every shot masks the cards' portrait ring (ringMaskedOptions), as Home's states do. */
const ONLINE_THERAPY_STATES = [
  {
    id: 'online-therapy-topic-low-mood',
    name: 'Online therapy · Low mood topic',
    // The viewport only, with the topics at its top: a full-element capture lets
    // Chromium move the topic row's scroll while it draws beyond the viewport.
    act: async (p) => {
      await p.getByRole('group', { name: 'Topics' }).getByRole('button', { name: 'Low mood' }).click();
      const top = await p.getByRole('heading', { name: 'Therapy can help with' })
        .evaluate((h) => h.getBoundingClientRect().top + window.scrollY - 24);
      await scrollToY(p, top);
    },
    capture: (p) => p,
  },
  {
    id: 'online-therapy-faq-therapist',
    name: 'Online therapy · Your therapist questions',
    act: async (p) => {
      await p.getByRole('tab', { name: 'Your therapist' }).click();
      await toTop(p);
    },
  },
  {
    id: 'online-therapy-faq-cost',
    name: 'Online therapy · Cost questions',
    act: async (p) => {
      await p.getByRole('tab', { name: 'Cost' }).click();
      await toTop(p);
    },
  },
];

test.describe('Online therapy states', () => {
  for (const st of ONLINE_THERAPY_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/ad-malayalipsychologist', width, appOrigin: baseURL });
        const anchor = page.getByText('Meera Nair', { exact: true });
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        // Each state clicks below the cards, so the page scrolls past them and the
        // concern marquee stops where the browser's visibility report lands (as in
        // Home's scrolled states): masked on every platform, like those.
        const opts = ringMaskedOptions(page);
        opts.mask = [...(opts.mask || []), page.locator('[data-marquee]')];
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, opts);
      });
    }
  }
});

// A click on a section further down scrolls the page, so the site header slides away and,
// from 768, the pinned bar goes up with it. The scroll event comes in real time and the
// header reads it on a frame of the held clock: run the clock until it has, then let the
// slide (real time) end, or the bar is caught at either place.
async function headerSlidAway(p) {
  await expect(async () => {
    await advance(p);
    if (await p.locator('header[data-site-header]').count()) {
      await expect(p.locator('html')).toHaveAttribute('data-k-header-hidden', { timeout: 100 });
    }
  }).toPass({ timeout: 10_000 });
  await p.evaluate(() => Promise.all(document.getAnimations()
    .filter((a) => Number.isFinite(Number(a.effect?.getComputedTiming().endTime)))
    .map((a) => a.finished.catch(() => {}))));
}

/* Therapist profile states (story 3.2, requirement 1; Figma 7858:80652, 7858:82733,
   7981:20859, 8012:21196). Each opens the profile as above, does one thing, lets
   the fake clock run, then captures. The ring's turn is still in the gate
   (reduced motion), so the ring is drawn as at rest.
     story viewer     the photo opens the story viewer (the screen; the clip masked)
     video viewer     the first "See how Meera works" tile opens the video viewer
                      (the screen; the clip masked)
     FAQ              the questions with the first one open, as it loads (the screen)
     later day        Availability with tomorrow picked (the section)
     concerns         all seven concern lines (the section)
     media videos     Media on Videos (the section) */
/** A clip plays and decodes on the browser's own clock, a little differently each
    run: pause it at its start (so the progress bar and the scrubber read 0) and
    mask its picture in the shot (maskVideo). The page's timers are on the paused
    fake clock, so the waiting is done here. */
const stillVideo = async (p) => {
  const video = p.locator('[data-story-viewer] video');
  await video.evaluate((v) => { v.pause(); v.currentTime = 0; });
  await expect.poll(() => video.evaluate((v) => !v.seeking && v.currentTime === 0)).toBe(true);
  await advance(p, 500);
};
const sectionTop = (p, loc) => loc.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
const PROFILE_STATES = [
  {
    id: 'therapist-profile-story-viewer',
    name: 'Therapist profile · story viewer',
    act: async (p) => {
      await p.getByRole('button', { name: "Watch Meera's story" }).click();
      await p.getByRole('dialog', { name: 'Meera Nair — story' }).waitFor({ state: 'visible' });
      await advance(p);
      await stillVideo(p);
    },
    capture: (p) => p,
    maskVideo: true,
  },
  {
    id: 'therapist-profile-video-viewer',
    name: 'Therapist profile · video viewer',
    act: async (p) => {
      await p.getByRole('button', { name: 'A short hello' }).click();
      await p.getByRole('dialog', { name: 'Meera Nair — video' }).waitFor({ state: 'visible' });
      await advance(p);
      await stillVideo(p);
    },
    capture: (p) => p,
    maskVideo: true,
  },
  {
    id: 'therapist-profile-faq-first-open',
    name: 'Therapist profile · first FAQ open',
    act: async (p) => {
      const top = await sectionTop(p, p.getByRole('heading', { name: 'You might be wondering' }));
      await scrollToY(p, top - 140);
    },
    capture: (p) => p,
  },
  /* 'therapist-profile-later-day' (a later day picked in Availability) is gone:
     D3.3 removed the profile's Availability section and its day picker (the Book
     bar's availabilityText and the booking flow's ?step=date replace it), so
     there is no state left to capture. Its baselines are left as they are (D8). */
  {
    id: 'therapist-profile-concerns-all',
    name: 'Therapist profile · all concerns',
    act: async (p) => {
      await p.getByRole('button', { name: 'Show all concerns' }).click();
      await headerSlidAway(p);
    },
    capture: (p) => p.locator('[data-concern-lines]'),
  },
  {
    id: 'therapist-profile-media-videos',
    name: 'Therapist profile · Media on Videos',
    act: async (p) => {
      await p.getByRole('button', { name: 'Videos (4)' }).click();
      await headerSlidAway(p);
    },
    capture: (p) => p.locator('[data-sec="media"]'),
    rasterThreshold: { 390: 0.008, 768: 0.008, 900: 0.008 },
  },
];

test.describe('Therapist profile states', () => {
  for (const st of PROFILE_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: `/service-page/${THERAPIST_SLUG}`, width, appOrigin: baseURL });
        // includeHidden: with the story or video viewer open, the page behind it is
        // aria-hidden (story 3.11), and the anchor still marks the content area.
        const anchor = page.getByRole('heading', { name: 'Meera Nair', includeHidden: true });
        await waitForPage(page, anchor);
        await settle(page);
        await st.act(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        const opts = platformScreenshotOptions(page);
        if (st.maskVideo) {
          opts.mask = [...(opts.mask || []), page.locator('[data-story-viewer] video')];
          opts.maskColor = '#FF00FF';
        }
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, { ...opts, ...rasterNoise(st, width) });
      });
    }
  }
});

/* The login (story 3.4; Figma section "Login" 7858:83253). The sheet opens from
   Home's Log in, as it does inside the site (a sign-in link opened as the first
   Koott page shows the full page /login instead, lib/loginEntry). It portals into
   its own data-k-skin="dec12" scope on <body>, so the content area is that scope
   and Home under the veil is hidden: these shots do not move with Home. The shot
   is the screen (the veil, the sheet and its floating close button).
     Login sheet          the phone step, WhatsApp (7858:83254)
     SMS                  after "Try another way"
     code                 after Continue: the countdown (7858:84100)
     wrong code           red boxes, the message and Resend (7858:84877)
     resend chooser       Resend after a wrong code: SMS / WhatsApp (10280:30363)
     about you            a number with no account (7858:85266)
     /login               the full page on its phone step (10280:31284) */
const NEW_NUMBER = '9000000001';
const loginSheet = (p) => p.locator('[data-login-scope]').getByRole('dialog');
const toCode = async (p, phone = LOGIN_PHONE) => {
  const sheet = loginSheet(p);
  await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(phone);
  await sheet.getByRole('button', { name: 'Continue' }).click();
  await sheet.getByRole('heading', { name: 'Enter verification code' }).waitFor({ state: 'visible' });
  await advance(p, 500);
};
const wrongCode = async (p) => {
  await toCode(p);
  await loginSheet(p).getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially('111111');
  await loginSheet(p).getByRole('alert').waitFor({ state: 'visible' });
  await advance(p, 500);
};
const LOGIN_STATES = [
  { id: 'login-sheet', name: 'Login sheet', act: async () => {} },
  {
    id: 'login-sheet-sms',
    name: 'Login sheet · SMS',
    act: async (p) => {
      await loginSheet(p).getByRole('button', { name: 'Try another way' }).click();
      await advance(p, 500);
    },
  },
  {
    id: 'login-sheet-code',
    name: 'Login sheet · code',
    // Shot before the countdown's first tick (1000 ms after the send): when the tick
    // repaints "00:29" just before the capture, the third box (under the countdown)
    // draws its corners 1 px differently now and then. 200 + 500 ms: still 00:30.
    act: async (p) => {
      const sheet = loginSheet(p);
      await sheet.getByRole('textbox', { name: /WhatsApp number/ }).fill(LOGIN_PHONE);
      await sheet.getByRole('button', { name: 'Continue' }).click();
      await sheet.getByRole('heading', { name: 'Enter verification code' }).waitFor({ state: 'visible' });
      await advance(p, 200);
    },
  },
  { id: 'login-sheet-wrong-code', name: 'Login sheet · wrong code', act: wrongCode },
  {
    id: 'login-sheet-resend-chooser',
    name: 'Login sheet · resend chooser',
    act: async (p) => {
      await wrongCode(p);
      await loginSheet(p).getByRole('button', { name: 'Resend' }).click();
      await loginSheet(p).getByText('Resend the code on').waitFor({ state: 'visible' });
      await advance(p, 500);
    },
  },
  {
    id: 'login-sheet-about-you',
    name: 'Login sheet · a little about you',
    act: async (p) => {
      await toCode(p, NEW_NUMBER);
      await loginSheet(p).getByRole('textbox', { name: 'Digit 1 of 6' }).pressSequentially(LOGIN_CODE);
      await loginSheet(p).getByRole('heading', { name: 'A little about you' }).waitFor({ state: 'visible' });
      await advance(p, 500);
    },
  },
];

test.describe('Login sheet', () => {
  for (const st of LOGIN_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/', width, appOrigin: baseURL });
        await page.getByText('Meera Nair', { exact: true }).first().waitFor({ state: 'visible' });
        await settle(page);
        await page.getByRole('button', { name: 'Log in', exact: true }).first().click();
        const sheet = loginSheet(page);
        await sheet.getByRole('heading', { name: 'Enter your WhatsApp number' }).waitFor({ state: 'visible' });
        await advance(page, 500);
        await st.act(page);
        // The pointer off the sheet (over the veil), so no button is drawn hovered.
        await page.mouse.move(0, 0);
        await advance(page, 500);
        await contentArea(page, sheet);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(page).toHaveScreenshot(`${st.id}-${width}.png`);
      });
    }
  }
});

test.describe('Login page', () => {
  for (const width of WIDTHS) {
    test(`Login page @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/login', width, appOrigin: baseURL });
      const anchor = page.locator('[data-login-page]');
      await page.getByRole('heading', { name: 'Enter your WhatsApp number' }).waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`login-page-${width}.png`);
    });
  }
});

/* Booking states the 7 Booking shots (the type step) don't take (story 3.3; Figma
   "Booking Flow" 7858:85648). Each opens /book/<slug> signed in, as the Booking shots
   do, and walks forward with the paused clock:
     plan          Individual therapy picked: Packages / Single (7858:85805)
     slot          a 3-session pack picked: today in the strip, its free starts (7858:85753)
     month         "View more dates" open: the month under the strip
     mode          3:00 PM picked: Online / In-person, the call rows (7858:85858)
     booking for   Video call picked: Myself from the account (10283:32545)
     review        Continue: Review and pay with the pack bill (7858:85934)
     coupon sheet  "Have a coupon?" on Review: Coupons & Offers (7999:3426)
     edit sheet    the Mode row on Review: the mode step in a sheet
     leave         a header link from Review (from 1024, where the header shows its links):
                   "Leaving already?" with the slot still reserved
   The sheets portal inside the page's 12 Dec scope, so the content area holds them. */
const tick = (p, ms = 1000) => advance(p, ms);
const bookingTo = {
  plan: async (p) => {
    await p.getByRole('button', { name: 'Individual therapy' }).click();
    await p.getByRole('heading', { name: 'Select session plan' }).waitFor({ state: 'visible' });
    await tick(p);
  },
  slot: async (p) => {
    await bookingTo.plan(p);
    await p.getByRole('button', { name: /^3 sessions/ }).click();
    await p.getByRole('heading', { name: 'Select slot' }).waitFor({ state: 'visible' });
    await settle(p);
  },
  mode: async (p) => {
    await bookingTo.slot(p);
    await p.getByRole('group', { name: 'Free start times' }).getByRole('button', { name: '3:00 PM' }).click();
    await p.getByRole('heading', { name: 'How would you like to talk?' }).waitFor({ state: 'visible' });
    await tick(p);
  },
  about: async (p) => {
    await bookingTo.mode(p);
    await p.getByRole('button', { name: 'Video call' }).click();
    await p.getByRole('heading', { name: 'Booking for' }).waitFor({ state: 'visible' });
    await tick(p);
  },
  review: async (p) => {
    await bookingTo.about(p);
    await p.getByRole('button', { name: 'Continue' }).click();
    await p.getByRole('heading', { name: 'Review and pay' }).waitFor({ state: 'visible' });
    await settle(p);
  },
};
const BOOKING_STATES = [
  { id: 'booking-plan', name: 'Booking · plan', act: bookingTo.plan },
  { id: 'booking-slot', name: 'Booking · slot', act: bookingTo.slot },
  {
    id: 'booking-month',
    name: 'Booking · month',
    act: async (p) => {
      await bookingTo.slot(p);
      await p.getByRole('button', { name: 'View more dates' }).click();
      await settle(p);
    },
  },
  { id: 'booking-mode', name: 'Booking · mode', act: bookingTo.mode },
  { id: 'booking-for', name: 'Booking · booking for', act: bookingTo.about },
  { id: 'booking-review', name: 'Booking · review', act: bookingTo.review },
  {
    id: 'booking-coupon-sheet',
    capture: (p) => p, // the screen: a sheet is fixed to it, the review runs past it
    name: 'Booking · coupon sheet',
    act: async (p) => {
      await bookingTo.review(p);
      await p.getByRole('button', { name: 'Have a coupon?' }).click();
      await p.getByRole('dialog', { name: 'Coupons & Offers' }).waitFor({ state: 'visible' });
      await tick(p);
    },
  },
  {
    id: 'booking-edit-sheet',
    capture: (p) => p, // the screen: a sheet is fixed to it, the review runs past it
    name: 'Booking · edit sheet',
    act: async (p) => {
      await bookingTo.review(p);
      await p.getByRole('button', { name: /^Mode/ }).click();
      await p.getByRole('dialog', { name: 'How would you like to talk?' }).waitFor({ state: 'visible' });
      await tick(p);
    },
  },
  {
    id: 'booking-leave',
    capture: (p) => p, // the screen: a sheet is fixed to it, the review runs past it
    name: 'Booking · leave',
    fromWidth: 1024,
    act: async (p) => {
      await bookingTo.review(p);
      await p.getByRole('link', { name: 'Find a therapist' }).first().click();
      await p.getByRole('dialog', { name: 'Leaving already?' }).waitFor({ state: 'visible' });
      await tick(p);
    },
  },
];

test.describe('Booking states', () => {
  for (const st of BOOKING_STATES) {
    for (const width of WIDTHS.filter((w) => w >= (st.fromWidth || 0))) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: `/book/${THERAPIST_SLUG}`, width, client: true, appOrigin: baseURL });
        const anchor = page.getByText('Meera Nair');
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        await page.mouse.move(0, 0);
        await tick(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  }
});

/* My sessions states the 7 My sessions shots (Upcoming, the next card, the refunds
   banner) don't take (story 3.6; Figma 8063:4171, 8064:26300, 8074:13727). Each opens
   /profile/sessions signed in, as those shots do:
     past          the Past tab: a rated and an unrated completed session, a cancelled
                   one with its refund, and a no-show (the fixture's no-show is added
                   here only, so no other shot moves)
     next abroad   a client in London: IST first, then "or" the London time and GMT;
                   the next session carries a saved note (the NOTES block)
     note sheet    "Send a note..." on the next card, a line typed: the sheet portals
                   inside the page's 12 Dec scope (the screen) */
const MY_SESSIONS_STATES = [
  {
    id: 'my-sessions-past',
    name: 'My sessions · Past tab',
    overrides: { 'GET /clients/sessions': clientSessionsWithNoShow },
    act: async (p) => {
      await p.getByRole('tab', { name: 'Past' }).click();
      await p.getByText('No Show', { exact: true }).waitFor({ state: 'visible' });
      await advance(p);
    },
  },
  {
    id: 'my-sessions-next-abroad',
    name: 'My sessions · next session abroad',
    timezoneId: 'Europe/London',
    overrides: { 'GET /clients/sessions': clientSessionsWithNote },
    act: async (p) => {
      await p.getByText('GMT', { exact: true }).waitFor({ state: 'visible' });
      await advance(p);
    },
  },
  {
    id: 'my-sessions-note-sheet',
    name: 'My sessions · note sheet',
    capture: (p) => p, // the screen: the sheet is fixed to it
    act: async (p) => {
      await p.getByRole('button', { name: 'Send a note...' }).click();
      const sheet = p.getByRole('dialog', { name: 'Notes to Meera' });
      await sheet.waitFor({ state: 'visible' });
      await sheet.getByRole('textbox').fill('I have been feeling overwhelmed lately, and I find it hard to focus.');
      await advance(p);
    },
  },  /* Story 5.2: the next card's ⋮ menu open (Account's menu; Figma 10229:16659). */
  {
    id: 'my-sessions-menu',
    name: 'My sessions · ⋮ menu open',
    // The open menu itself (its popover, border to border). The whole screen drew the
    // next card's bottom-right corner one of two ways from load to load at 1400 (17 px,
    // 2 loads in 10, at any worker count; not the menu's position, its animation or a
    // partial repaint). The card is the my-sessions shots' subject; this state's is the menu.
    capture: (p) => p.locator('[data-trigger="MenuTrigger"]').filter({ has: p.getByRole('menu', { name: 'Session options' }) }),
    act: async (p) => {
      await p.getByRole('button', { name: 'Session options' }).click();
      await menuOpen(p.getByRole('menu', { name: 'Session options' }));
      await advance(p);
    },
  },
];

for (const st of MY_SESSIONS_STATES) {
  test.describe(`My sessions states · ${st.name}`, () => {
    if (st.timezoneId) test.use({ timezoneId: st.timezoneId });
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/profile/sessions', width, client: true, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByText('Meera Nair');
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        await page.mouse.move(0, 0);
        await advance(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}

/* Session details' other states (story 3.7; Figma 8063:4315, 10101:11911, 10229:16475).
   The page itself (session-details) is the upcoming session from a pack; these are a
   completed pack session to rate (with a coupon), a completed single session (Book a
   follow-up in the info card), a cancelled one, and the upcoming one with ⋮ open. */
const SESSION_DETAILS_STATES = [
  {
    id: 'session-details-rate',
    name: 'Session details · completed from a pack, to rate',
    path: `/profile/sessions/${RATE_SESSION_ID}`,
    overrides: { [`GET /clients/sessions/${RATE_SESSION_ID}`]: sessionToRate },
    act: async (p) => { await p.getByText('How was your session?').waitFor({ state: 'visible' }); },
  },
  {
    id: 'session-details-single',
    name: 'Session details · completed single session',
    path: `/profile/sessions/${SINGLE_SESSION_ID}`,
    anchor: 'Arjun Varma',
    act: async (p) => { await p.getByRole('button', { name: 'Book a follow-up' }).waitFor({ state: 'visible' }); },
  },
  {
    id: 'session-details-cancelled',
    name: 'Session details · cancelled',
    path: `/profile/sessions/${CANCELLED_SESSION_ID}`,
    anchor: 'Arjun Varma',
    act: async (p) => { await p.getByText('Session cancelled').waitFor({ state: 'visible' }); },
  },
  {
    id: 'session-details-menu',
    name: 'Session details · ⋮ menu open',
    path: `/profile/sessions/${SESSION_ID}`,
    capture: (p) => p, // the screen: the menu pops over the page
    act: async (p) => {
      await p.getByRole('button', { name: 'Session options' }).click();
      await menuOpen(p.getByRole('menu', { name: 'Session options' }));
      await advance(p);
    },
  },
  /* Story 5.2: the change sheet over Session details (new states; no Figma frame draws
     its steps, H97): the choices, the time (booking's slot step), the cancel rule, and
     the late step for a session tonight. */
  {
    id: 'session-details-change-choices',
    name: 'Session details · change sheet, choices',
    path: `/profile/sessions/${SESSION_ID}`,
    capture: (p) => p,
    act: async (p) => {
      await p.getByRole('button', { name: 'Reschedule or cancel' }).click();
      await p.getByRole('dialog', { name: 'Manage your session' }).waitFor({ state: 'visible' });
      await advance(p);
    },
  },
  {
    id: 'session-details-change-time',
    name: 'Session details · change sheet, date and time',
    path: `/profile/sessions/${SESSION_ID}`,
    capture: (p) => p,
    act: async (p) => {
      await p.getByRole('button', { name: 'Reschedule or cancel' }).click();
      await p.getByRole('button', { name: /Change Date & Time/ }).click();
      const sheet = p.getByRole('dialog', { name: 'Reschedule Session' });
      await sheet.getByRole('button', { name: /^FRI 11 December/ }).click();
      await sheet.getByRole('button', { name: '7:30 PM', exact: true }).click();
      await advance(p);
    },
  },
  {
    id: 'session-details-change-cancel',
    name: 'Session details · change sheet, cancel',
    path: `/profile/sessions/${SESSION_ID}`,
    capture: (p) => p,
    act: async (p) => {
      await p.getByRole('button', { name: 'Reschedule or cancel' }).click();
      await p.getByRole('button', { name: 'Cancel this session' }).click();
      await p.getByRole('dialog', { name: 'Update your session' }).waitFor({ state: 'visible' });
      await advance(p);
    },
  },
  {
    id: 'session-details-change-late',
    name: 'Session details · change sheet, less than 24 hours',
    path: `/profile/sessions/${SESSION_ID}`,
    overrides: { [`GET /clients/sessions/${SESSION_ID}`]: () => ({ session: { ...sessionById(SESSION_ID), scheduled_date: '2026-12-08', scheduled_time: '20:00:00' } }) },
    capture: (p) => p,
    act: async (p) => {
      await p.getByRole('button', { name: 'Reschedule or cancel' }).click();
      await p.getByRole('button', { name: 'Cancel this session' }).click();
      await p.getByRole('dialog', { name: 'Cancel this session?' }).waitFor({ state: 'visible' });
      await advance(p);
    },
  },
];

for (const st of SESSION_DETAILS_STATES) {
  test.describe(`Session details states · ${st.name}`, () => {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: st.path, width, client: true, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByText(st.anchor || 'Meera Nair');
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        await page.mouse.move(0, 0);
        await advance(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}

/* Payments' other state (story 3.8; Figma 8074:13442). The page's own shots already
   take the Active refunds banner and the Refund in progress, Refunded and Paid cards;
   this one adds a Partly refunded pack with no session linked (no View Details), so
   every badge is in one shot. */
const PAYMENTS_STATES = [
  {
    id: 'payments-every-badge',
    name: 'Payments · every badge',
    overrides: { 'GET /clients/payments': clientPaymentsEveryBadge },
    act: async (p) => { await p.getByText('Partly refunded', { exact: true }).waitFor({ state: 'visible' }); },
  },
];

for (const st of PAYMENTS_STATES) {
  test.describe(`Payments states · ${st.name}`, () => {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/profile/payments', width, client: true, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByText('₹8,100');
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        await page.mouse.move(0, 0);
        await advance(page);
        const root = await contentArea(page, anchor);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(root).toHaveScreenshot(`${st.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}

/* Refund details' other states (story 3.9; Figma 8063:4596). The page's own shots are
   the Refunds list (one refund in progress, one completed) and the completed refund's
   details (paid by card); these are the refund still on its way (the orange clock, the
   timeline's last step to come, paid by UPI) and the completed one as if booked with a
   coupon and with no method or paid-at stored (the saved strip, "the account you paid
   from", no "Paid on"). The estimate on the list comes from the gate's fixed clock. */
const REFUND_DETAILS_STATES = [
  {
    id: 'refund-details-open',
    name: 'Refund details · in progress',
    path: `/profile/refunds/${OPEN_REFUND_ID}`,
    heading: 'Refund on its way',
  },
  {
    id: 'refund-details-coupon',
    name: 'Refund details · coupon, no method stored',
    path: `/profile/refunds/${REFUND_ID}`,
    heading: 'Refund completed',
    overrides: { 'GET /clients/refunds': clientRefundsCouponNoMethod },
  },
];

for (const st of REFUND_DETAILS_STATES) {
  test.describe(`Refund details states · ${st.name}`, () => {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: st.path, width, client: true, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByRole('heading', { name: st.heading });
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await page.mouse.move(0, 0);
        await advance(page);
        const root = await contentArea(page, anchor);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(root).toHaveScreenshot(`${st.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}

/* Account's other states (story 3.5; Figma 8055:4157, 8080:31500). The page's own shots
   already take the pack (Validity, the pips, Book Follow-up) and the next session in
   India; these are the ⋮ menu open, its "Add to calendar" choices open, a saved note
   (the NOTES block), and a client in London (IST first, then her own clock). */
const ACCOUNT_STATES = [
  {
    id: 'account-menu',
    name: 'Account · ⋮ menu open',
    capture: (p) => p, // the screen: the menu pops over the page
    act: async (p) => {
      await p.getByRole('button', { name: 'Session options' }).click();
      await menuOpen(p.getByRole('menu', { name: 'Session options' }));
      await advance(p);
    },
  },
  {
    id: 'account-calendar',
    name: 'Account · Add to calendar choices',
    capture: (p) => p,
    act: async (p) => {
      await p.getByRole('button', { name: 'Session options' }).click();
      await p.getByRole('menuitem', { name: 'Add to calendar' }).click();
      await menuOpen(p.getByRole('menu', { name: 'Add to calendar' }));
      await advance(p);
    },
  },
  {
    id: 'account-note',
    name: 'Account · saved note',
    overrides: { 'GET /clients/sessions': clientSessionsWithNote },
    act: async (p) => { await p.getByText('Notes', { exact: true }).waitFor({ state: 'visible' }); },
  },
  {
    id: 'account-abroad',
    name: 'Account · client in London',
    timezoneId: 'Europe/London',
    overrides: { 'GET /clients/profile': clientProfileAbroad },
    act: async (p) => { await p.getByText('GMT', { exact: true }).waitFor({ state: 'visible' }); },
  },
];

for (const st of ACCOUNT_STATES) {
  test.describe(`Account states · ${st.name}`, () => {
    if (st.timezoneId) test.use({ timezoneId: st.timezoneId });
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/profile', width, client: true, appOrigin: baseURL, overrides: st.overrides });
        const anchor = page.getByRole('heading', { level: 1, name: 'Asha Menon' });
        await anchor.first().waitFor({ state: 'visible' });
        await page.getByText('Meera Nair').first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        await page.mouse.move(0, 0);
        await advance(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}

/* The therapist listing (story 4.1; 12 Dec Figma 7858:80302, 10213:7186,
   10214:11203, 10213:7218), recorded at the 17 Dec fidelity:
     listing        the bare URL: the bar, the search, the chips, six cards, the end line
     sheet empty    "Filters" opens the sheet on Conditions, nothing ticked (the screen)
     sheet picked   Anxiety and Depression ticked in the draft, not applied (the screen)
   Each masks the cards' portrait ring (ringMaskedOptions: a known flake, fix held). */
const openListingSheet = async (p) => {
  await p.locator('[data-listing] [data-filter-chip-row]').getByRole('button', { name: 'Filters' }).click();
  await p.getByRole('dialog', { name: 'Filters' }).waitFor({ state: 'visible' });
  await advance(p);
};
const LISTING_STATES = [
  { id: 'listing', name: 'Listing', act: async () => {} },
  { id: 'listing-filter-sheet-empty', name: 'Listing · filter sheet, nothing ticked', act: openListingSheet, capture: (p) => p },
  {
    id: 'listing-filter-sheet-selected',
    name: 'Listing · filter sheet, two ticked',
    act: async (p) => {
      await openListingSheet(p);
      const sheet = p.getByRole('dialog', { name: 'Filters' });
      // D5.1 removed the Conditions pane; the shared sheet (D2.6) opens on Concerns, as Home's does.
      await sheet.locator('label', { hasText: 'Anxiety disorders' }).click();
      await sheet.locator('label', { hasText: 'Depressive disorders' }).click();
      await advance(p);
    },
    capture: (p) => p,
  },
];

test.describe('Listing', () => {
  for (const st of LISTING_STATES) {
    for (const width of WIDTHS) {
      test(`${st.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: '/book-malayali-psychologists', width, appOrigin: baseURL });
        const anchor = page.getByText('Meera Nair', { exact: true });
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        await st.act(page);
        const root = await contentArea(page, anchor);
        const target = st.capture ? st.capture(page) : root;
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(target).toHaveScreenshot(`${st.id}-${width}.png`, ringMaskedOptions(page));
      });
    }
  }
});

/* The service pages on the one ServicePage template (story 7.1), recorded at the
   17 Dec fidelity (12 Dec Figma 10346:7579, 10348:7507, 10367:7658): a condition
   page and the two city pages with their own frames, the whole page from the
   hero to the closing band. The cards' portrait ring is masked (ringMaskedOptions:
   a known flake, fix held). */
const SERVICE_PAGES = [
  { id: 'condition-page', name: 'Condition page', path: '/anxiety-treatment' },
  { id: 'location-kochi', name: 'Location Kochi', path: '/best-psychologist-in-kochi' },
  { id: 'location-dubai', name: 'Location Dubai', path: '/malayalam-online-counselling-in-dubai' },
];

for (const sp of SERVICE_PAGES) {
  test.describe(sp.name, () => {
    for (const width of WIDTHS) {
      test(`${sp.name} @ ${width}px`, async ({ page, baseURL }) => {
        const api = await openForCapture(page, { path: sp.path, width, appOrigin: baseURL });
        const anchor = page.getByText('Meera Nair', { exact: true });
        await anchor.first().waitFor({ state: 'visible' });
        await settle(page);
        const root = await contentArea(page, anchor);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(root).toHaveScreenshot(`${sp.id}-${width}.png`, ringMaskedOptions(page));
      });
    }
  });
}

// Story 6.1: About v3 at /about-us (Figma 10183:13858), all 7 widths. The
// people's photos are the site's own from koott.in (not loaded here: the mock's
// stand-in, or the lime tile behind each, shows); under reduced motion the gallery, the floating
// accents and the stats stand still. "What you can count on" anchors the shot.
test.describe('About', () => {
  for (const width of WIDTHS) {
    test(`About @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/about-us', width, appOrigin: baseURL });
      const anchor = page.getByRole('heading', { level: 2, name: 'What you can count on' });
      await anchor.waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`about-${width}.png`, platformScreenshotOptions(page));
    });
  }
});

// Story 7.2: the Concerns hub at /counselling (Figma 10312:10463), all 7 widths.
// No therapist cards on the hub: the "Browse by topic" heading anchors the shot.
test.describe('Concerns hub', () => {
  for (const width of WIDTHS) {
    test(`Concerns hub @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/counselling', width, appOrigin: baseURL });
      const anchor = page.getByRole('heading', { level: 2, name: 'Browse by topic' });
      await anchor.waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`concerns-hub-${width}.png`, platformScreenshotOptions(page));
    });
  }
});

// Story 6.2: the Blog hub at /blog (Figma 10312:11056) and a post (10312:11462),
// all 7 widths, from the mock's blog (fixtures/blog.mjs, koott-b 6.4's shapes):
// the hub's topics, editor's pick, twelve latest posts and Figma's "1 2 3 … 12";
// the article frame's post with its reviewer, key points and blocks.
// "Browse by topic" anchors the hub; the post's h1 the post.
test.describe('Blog hub', () => {
  for (const width of WIDTHS) {
    test(`Blog hub @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/blog', width, appOrigin: baseURL });
      const anchor = page.getByRole('heading', { level: 2, name: 'Browse by topic' });
      await anchor.waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`blog-hub-${width}.png`, platformScreenshotOptions(page));
    });
  }
});

test.describe('Blog article', () => {
  for (const width of WIDTHS) {
    test(`Blog article @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/post/anxiety-vs-stress-whats-the-difference', width, appOrigin: baseURL });
      const anchor = page.getByRole('heading', { level: 1, name: /^Anxiety vs stress/ });
      await anchor.waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`blog-article-${width}.png`, platformScreenshotOptions(page));
    });
  }
});

// Story 6.3: Careers v2 at /jobs (Figma 10312:10072), Events at /events
// (10355:7671) and an event's page (10359:7619) with its states (10359:8100),
// all 7 widths, from the mock's jobs and events (fixtures/careers.mjs,
// fixtures/events.mjs; koott-b 6.4's shapes). The event's page: upcoming and
// signed out; registered (signed in, the registration read says so); live (the
// live fixture on the gate's clock, signed in and registered: the join card);
// ended; cancelled. The page's own client state settles on real-time signals
// (data-event-state, data-registration), then the usual settle.
test.describe('Careers', () => {
  for (const width of WIDTHS) {
    test(`Careers @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/jobs', width, appOrigin: baseURL });
      const anchor = page.getByRole('heading', { level: 2, name: 'Open roles' });
      await anchor.waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`careers-${width}.png`, platformScreenshotOptions(page));
    });
  }
});

test.describe('Events', () => {
  for (const width of WIDTHS) {
    test(`Events @ ${width}px`, async ({ page, baseURL }) => {
      const api = await openForCapture(page, { path: '/event-list', width, appOrigin: baseURL });
      const anchor = page.getByRole('tab', { name: 'Upcoming' });
      await anchor.waitFor({ state: 'visible' });
      await settle(page);
      const root = await contentArea(page, anchor);
      expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
      expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
      await expect(root).toHaveScreenshot(`events-${width}.png`, { ...platformScreenshotOptions(page), ...rasterNoise({ rasterThreshold: { 390: 0.008 } }, width) });
    });
  }
});

const EVENT_SHOTS = [
  { name: 'event-detail', slug: EVENT_SLUGS.upcoming, state: 'upcoming', registration: 'unknown' },
  { name: 'event-detail-registered', slug: EVENT_SLUGS.upcoming, state: 'upcoming', registration: 'registered', client: true },
  { name: 'event-detail-live', slug: EVENT_SLUGS.live, state: 'live', registration: 'registered', client: true },
  { name: 'event-detail-ended', slug: EVENT_SLUGS.ended, state: 'ended', registration: 'unknown' },
  { name: 'event-detail-cancelled', slug: EVENT_SLUGS.cancelled, state: 'cancelled', registration: 'unknown' },
];

for (const shot of EVENT_SHOTS) {
  test.describe(shot.name, () => {
    for (const width of WIDTHS) {
      test(`${shot.name} @ ${width}px`, async ({ page, baseURL }) => {
        const overrides = shot.client ? { [`GET /events/${shot.slug}/registration`]: REGISTERED } : undefined;
        const api = await openForCapture(page, { path: `/event-details/${shot.slug}`, width, appOrigin: baseURL, client: Boolean(shot.client), overrides });
        await page.locator(`[data-event-state="${shot.state}"]`).waitFor({ state: 'attached' });
        await page.locator(`[data-registration="${shot.registration}"]`).waitFor({ state: 'attached' });
        const anchor = page.getByRole('heading', { level: 1 });
        await anchor.waitFor({ state: 'visible' });
        await settle(page);
        const root = await contentArea(page, anchor);
        expect(api.unmatched, 'calls the mock backend has no fixture for').toEqual([]);
        expect(api.cspViolations, 'report-only CSP violations').toEqual([]);
        await expect(root).toHaveScreenshot(`${shot.name}-${width}.png`, platformScreenshotOptions(page));
      });
    }
  });
}
