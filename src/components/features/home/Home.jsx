'use client';

/**
 * Home — the 12 Dec Figma (story 3.15; features/home since story 3.1).
 *
 * Built to Figma "Home mobile · DS2 test" (7858:79928) as it stood on 12 Dec,
 * drawn at 402, with its states: the sticky search and chips (7858:80302), the
 * compact bar (8036:30214), the language tooltip (10255:22017, inside the
 * shared TherapistCard) and the filter sheet (10214:11203 / 10213:7218). The
 * page's own root carries data-k-skin="dec12", so the 12 Dec values apply here
 * only; the login sheet, the site menu and the follow-up sheet stay outside it.
 *
 * Blocks, top to bottom (the top aligned to the confirmed frame 10699:12890 in
 * D2.5, with the 18 Dec SEO doc's words and order):
 *   bar           menu · logo · Log In on white (10639:9607)
 *   hero          HomeHero: the sky card, the page's one h1 (the SEO doc's line)
 *                 in a frosted pill, the folding headline, Consult a therapist
 *                 (10704:14787); D11.2: the sky or Christmas version, the
 *                 entrance after the preloader, and snow over the page in season
 *   badges        TrustBadges: Expert Clinicians, 1M+, 46k+ between laurels
 *                 (10699:14615; homeContent HOME_STATS 'badges')
 *   therapists    the list section (D2.3): its h2, the search and the chips
 *                 (TherapistFilters, the listing's own: Filters / Concerns /
 *                 Expertise / Language / Availability), a card per therapist, soonest free time first;
 *                 View all therapists. "Consult a therapist" scrolls here; once
 *                 the search reaches the bar, the bar tucks away and the search
 *                 and chips pin at the top (bookingView), a full-screen, ready
 *                 to book view; back above it, the bar returns. The URL stays `/`.
 *                 PromiseCard follows the 3rd card (D2.4).
 *                 D11.5: the pill's hint turns ("Search for" therapists,
 *                 concerns, … RotatingHint); the chips sit on solid white; past
 *                 the pin, going down, the band folds (lib/useFinderFold): the
 *                 chips fold away and the search makes room for a round filter
 *                 button that opens the same sheet; going back up, they return.
 *                 HOME_BATCH (6) cards show; "View all therapists" brings the
 *                 next 6 in place, each rising in a little after the last, and
 *                 once all are shown it is the link to the listing. The cards
 *                 keep the API's order (pinned first, lib/therapistOrder); their
 *                 marquee reads the Concerns labels of the therapist's concerns.
 *
 * Below the list (D2.4; Figma 10699:12890, the confirmed frame, in the 18 Dec
 * SEO doc's order; one component per section, words in homeContent.js):
 *   WhatsAppBand  "Not sure who to choose?" (SEO item c; was the help card)
 *   trust         cream panel, points, the trust numbers (HOME_STATS), curated
 *                 reviews (koott-b 3.13)
 *   recognised    RecognisedBy: approved logos only; not drawn while none are
 *   OurServices   eight cards, "From ₹…" from koott-b (lib/homeSections)
 *   FirstSession  "Your first session, step by step" (was How it works)
 *   AboutCard     "New to Koott?"
 *   LatestArticles the newest posts (lib/homeSections)
 *   HomeFaq       the FAQ page's questions under category chips
 *   HomeCta       the lime card, over the footer (PageShell footerOverlap)
 * The 12 Dec "Is online therapy right for me?" is gone (the SEO doc drops it).
 *
 * What it asks the server for (src/app/page.js, lib/homeTherapists): the list,
 * the card order (next free start, slots that day, availability), the Expertise
 * vocabulary and the curated reviews. Search and filters narrow the list in the
 * browser; the URL stays `/`. Applied filters are kept in page state and shared
 * through lib/filters/homeFilters (readHomeFilters) for "View all therapists" (4.1).
 * A signed-in client is also asked about (/clients/follow-up).
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { easeInOutCubic, scrollToY } from '@/lib/smoothScroll';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { track } from '@/analytics';
import { clientApi } from '@/lib/api/client';
import { publicApi } from '@/lib/api/public';
import { useApi } from '@/lib/api/useApi';
import { fetchTherapistOrder, applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { clientTimeZone } from '@/lib/sessionSlots';
import { useHydrated } from '@/lib/useHydrated';
import { relativeDate } from '@/lib/relativeDate';
import {
  dismissFollowUp, followUpToShow, isFollowUpDismissed, shouldAskFollowUp,
} from '@/lib/followUp';
import { useAuth } from '@/contexts/AuthContext';
import AuthModal from '@/components/features/login/AuthModal';
import { AUTH_ERROR_KEY, pendingLoginAction } from '@/lib/clientJourney';
import { staffDestination } from '@/lib/staffRoles';
import { TherapistCard } from '@/components/composites/TherapistCard';
import { TopBar } from '@/components/composites/TopBar';
import { isEmptySelection } from '@/components/composites/FilterSheet';
import { FilterButton, TherapistFilters, buildFilterPanes } from '@/components/composites/TherapistFilters';
import { CrisisHelp, RotatingHint, TherapistSearch, appliesCrisis } from '@/components/composites/TherapistSearch';
import { browseExperts, concernsOf, expertsOf } from '@/components/composites/TherapistSearch/searchSuggest';
import { matchesFilters } from '@/lib/filters/therapistFilters';
import { setHomeFilters } from '@/lib/filters/homeFilters';
import { listingHref } from '@/lib/filters/listingUrl';
import { labelsOf, matchesSearch } from '@/lib/filters/searchMatch';
import { bookHref, profileHref, toListCard, withConcernTags } from '@/lib/therapistCards';
import { SiteMenu } from '@/components/site/SiteMenu';
import { CardListSkeleton } from '@/components/skeletons/Skeletons';
import { homeFontVariables } from '@/styles/homeFont';
import FollowUpSheet from './FollowUpSheet';
import HomeHero from './HomeHero';
import Snowfall from './Snowfall';
import { useHeroTheme } from '@/lib/useHeroTheme';
import { useFinderFold } from '@/lib/useFinderFold';
import TrustBadges from './TrustBadges';
import RecognisedBy from './RecognisedBy';
import PromiseCard from './PromiseCard';
import WhatsAppBand from './WhatsAppBand';
import OurServices from './OurServices';
import FirstSession from './FirstSession';
import AboutCard from './AboutCard';
import LatestArticles from './LatestArticles';
import HomeFaq from './HomeFaq';
import HomeCta from './HomeCta';
import { HERO_SEARCH, HOME_LIST_H2, promiseIndex, statsFor } from './homeContent';
import { quickPicks } from './heroQuick';
import { TUCK_SLACK, bookingViewScrollY, isBookingView, tuckDuration, tuckLead } from './bookingView';
import s from './Home.module.css';
import { Logo } from '@/components/primitives/Logo';

/** Cards Home shows at first, and how many more each "View all therapists" brings (D11.5). */
export const HOME_BATCH = 6;
/** The arriving batch's stagger (ms per card; a little less each step, choreograph). */
const ARRIVE_DELAYS = [0, 45, 81, 112, 140, 162];

// Figma "Trust" in 7858:79928 (10183:9417). Words kept from 3.1 except the first point's title;
// the icons are Figma's solid shield-tick, lock-01 and translate-01.
const TRUST_POINTS = [
  {
    // The SEO doc's words (item d.i; Figma 10699:13700). copy review: "RCI & NCAHP Approved"
    title: 'Expert Clinical Care',
    desktopIcon: 'trust-shield',
    body: 'Human-first care; RCI & NCAHP Approved.',
    icon: <path fillRule="evenodd" clipRule="evenodd" d="M9.76186 0.907025C9.91995 0.884182 10.0805 0.884182 10.2386 0.907025C10.4208 0.933352 10.5903 0.997397 10.7249 1.04825L10.761 1.06185L15.338 2.77811C15.8528 2.97032 16.305 3.13912 16.6531 3.44597C16.9577 3.71441 17.1924 4.05298 17.3368 4.43244C17.5018 4.8662 17.5011 5.34879 17.5003 5.89833L17.5002 9.99989C17.5002 12.3554 16.2191 14.3192 14.8343 15.7619C13.4403 17.2142 11.8452 18.24 11.0018 18.7321L10.9677 18.7521C10.8137 18.8425 10.614 18.9598 10.3497 19.0165C10.1335 19.0628 9.86697 19.0628 9.65075 19.0165C9.38649 18.9598 9.18671 18.8425 9.0328 18.7521L8.99864 18.7321C8.15522 18.24 6.56019 17.2142 5.1661 15.7619C3.7813 14.3192 2.50022 12.3554 2.50022 9.99989L2.50011 5.89833C2.49931 5.3488 2.49861 4.8662 2.66367 4.43244C2.80806 4.05298 3.0427 3.71441 3.34729 3.44597C3.69548 3.13912 4.1476 2.97032 4.66242 2.77811L9.23945 1.06185L9.27552 1.04825C9.41014 0.997398 9.57967 0.933352 9.76186 0.907025ZM13.5061 8.08926C13.8316 7.76382 13.8316 7.23618 13.5061 6.91074C13.1807 6.58531 12.6531 6.58531 12.3276 6.91074L9.16687 10.0715L8.08946 8.99408C7.76402 8.66864 7.23638 8.66864 6.91095 8.99408C6.58551 9.31952 6.58551 9.84715 6.91095 10.1726L8.57761 11.8393C8.90305 12.1647 9.43069 12.1647 9.75613 11.8393L13.5061 8.08926Z" />,
  },
  {
    title: 'Only you and your therapist',
    desktopIcon: 'trust-lock',
    body: 'What you share stays between you two.',
    icon: <path fillRule="evenodd" clipRule="evenodd" d="M5 6.66667C5 3.90524 7.23858 1.66667 10 1.66667C12.7614 1.66667 15 3.90524 15 6.66667V7.62527C15.2355 7.67688 15.4615 7.75202 15.68 7.86331C16.3072 8.18289 16.8171 8.69283 17.1367 9.32003C17.3428 9.72448 17.4249 10.1551 17.4632 10.6235C17.5 11.0745 17.5 11.6281 17.5 12.2989V13.5344C17.5 14.2052 17.5 14.7589 17.4632 15.2099C17.4249 15.6783 17.3428 16.1089 17.1367 16.5133C16.8171 17.1405 16.3072 17.6504 15.68 17.97C15.2755 18.1761 14.8449 18.2582 14.3765 18.2965C13.9255 18.3334 13.3719 18.3333 12.7011 18.3333H7.29894C6.62812 18.3333 6.07448 18.3334 5.62348 18.2965C5.15506 18.2582 4.72448 18.1761 4.32003 17.97C3.69283 17.6504 3.18289 17.1405 2.86331 16.5133C2.65724 16.1089 2.5751 15.6783 2.53683 15.2099C2.49998 14.7589 2.49999 14.2052 2.5 13.5344V12.2989C2.49999 11.6281 2.49998 11.0745 2.53683 10.6235C2.5751 10.1551 2.65724 9.72448 2.86331 9.32003C3.18289 8.69283 3.69283 8.18289 4.32003 7.86331C4.53845 7.75202 4.76449 7.67688 5 7.62527V6.66667ZM13.3333 6.66667V7.50135H6.66667V6.66667C6.66667 4.82572 8.15905 3.33333 10 3.33333C11.8409 3.33333 13.3333 4.82572 13.3333 6.66667ZM10.8333 12.0833C10.8333 11.6231 10.4602 11.25 10 11.25C9.53976 11.25 9.16667 11.6231 9.16667 12.0833V13.75C9.16667 14.2102 9.53976 14.5833 10 14.5833C10.4602 14.5833 10.8333 14.2102 10.8333 13.75V12.0833Z" />,
  },
  {
    title: 'In your language',
    desktopIcon: 'trust-translate',
    body: 'Malayalam, English and more.',
    icon: <><path d="M7.49998 2.5C7.49998 2.03976 7.12688 1.66667 6.66665 1.66667C6.20641 1.66667 5.83331 2.03976 5.83331 2.5V3.33333H1.66665C1.20641 3.33333 0.833314 3.70643 0.833314 4.16667C0.833314 4.6269 1.20641 5 1.66665 5H8.56593C8.17812 6.64558 7.52632 8.16394 6.6467 9.51082C5.90559 8.81513 5.27709 7.98704 4.93428 7.17567C4.75516 6.75172 4.26627 6.55325 3.84232 6.73237C3.41837 6.91149 3.2199 7.40038 3.39902 7.82433C3.86047 8.9165 4.68384 9.98413 5.64565 10.8546C4.46033 12.2554 2.9922 13.4107 1.29579 14.2537C0.883638 14.4586 0.715565 14.9587 0.920385 15.3709C1.12521 15.783 1.62536 15.9511 2.03751 15.7463C3.9676 14.7871 5.63241 13.4674 6.96963 11.8698C7.30862 12.0865 7.65192 12.2741 7.9918 12.4268C8.41162 12.6154 8.90484 12.428 9.09346 12.0082C9.28207 11.5884 9.09464 11.0951 8.67483 10.9065C8.44154 10.8017 8.20537 10.6753 7.97049 10.5308C9.06106 8.89132 9.84611 7.02473 10.2735 5H11.6666C12.1269 5 12.5 4.6269 12.5 4.16667C12.5 3.70643 12.1269 3.33333 11.6666 3.33333H9.59707C9.58721 3.33316 9.57737 3.33316 9.56756 3.33333H7.49998V2.5Z" /><path fillRule="evenodd" clipRule="evenodd" d="M14.2936 7.75672C13.9502 7.59089 13.5498 7.59089 13.2064 7.75672C12.9077 7.90097 12.7457 8.15232 12.6653 8.28758C12.581 8.42929 12.4945 8.61019 12.4096 8.78789L10.0166 13.7914C10.0112 13.8021 10.006 13.8129 10.0011 13.8238L8.41488 17.1404C8.21631 17.5556 8.39191 18.0532 8.80711 18.2517C9.22231 18.4503 9.71986 18.2747 9.91844 17.8595L11.286 15H16.2139L17.5815 17.8595C17.7801 18.2747 18.2777 18.4503 18.6929 18.2517C19.1081 18.0532 19.2837 17.5556 19.0851 17.1404L17.4989 13.8238C17.494 13.8129 17.4888 13.8021 17.4834 13.7914L15.0904 8.78789C15.0055 8.61022 14.919 8.42928 14.8347 8.28758C14.7542 8.15232 14.5923 7.90097 14.2936 7.75672ZM13.75 9.84807L15.4168 13.3333H12.0831L13.75 9.84807Z" /></>,
  },
];

function SearchGlyph() {
  return (
    <svg className={s.searchIcon} viewBox="0 0 20 20" aria-hidden="true">
      <path d="m17.5 17.5-2.9-2.9m1.57-3.77a5.33 5.33 0 1 1-10.67 0 5.33 5.33 0 0 1 10.67 0Z" />
    </svg>
  );
}

function Stars({ rating }) {
  const n = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  if (!n) return null;
  return (
    <span className={s.stars} role="img" aria-label={`${n} out of 5 stars`}>
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} viewBox="0 0 14 14" aria-hidden="true"><path d="M7.37659 1.0358C7.13839 0.922229 6.86164 0.922229 6.62344 1.0358C6.41751 1.13399 6.30397 1.30446 6.24672 1.39798C6.18752 1.49466 6.12676 1.61782 6.06754 1.73786L4.81003 4.28545L1.99716 4.69659C1.86475 4.71591 1.72889 4.73574 1.61869 4.76224C1.51208 4.78788 1.31496 4.84332 1.1581 5.0089C0.97663 5.20045 0.891287 5.46365 0.925832 5.72524C0.955694 5.95136 1.08277 6.11192 1.15405 6.19524C1.22774 6.28136 1.32612 6.37714 1.422 6.47049L3.45654 8.45214L2.97648 11.2511C2.95382 11.3831 2.93057 11.5185 2.92162 11.6315C2.91296 11.7409 2.90459 11.9455 3.0135 12.1461C3.13948 12.378 3.36341 12.5406 3.62291 12.5888C3.84727 12.6303 4.03935 12.5591 4.14064 12.5171C4.24537 12.4736 4.36695 12.4097 4.48546 12.3473L7.00001 11.0249L9.51458 12.3473C9.63308 12.4097 9.75466 12.4736 9.85939 12.5171C9.96068 12.5591 10.1528 12.6303 10.3771 12.5888C10.6366 12.5406 10.8606 12.378 10.9865 12.1461C11.0954 11.9455 11.0871 11.7409 11.0784 11.6315C11.0695 11.5185 11.0462 11.3831 11.0236 11.2512L10.5435 8.45214L12.5781 6.47047C12.6739 6.37713 12.7723 6.28135 12.846 6.19524C12.9173 6.11192 13.0443 5.95136 13.0742 5.72524C13.1087 5.46365 13.0234 5.20045 12.8419 5.0089C12.6851 4.84332 12.488 4.78788 12.3813 4.76224C12.2711 4.73574 12.1353 4.71591 12.0029 4.69658L9.19 4.28545L7.93251 1.73791C7.87328 1.61786 7.81251 1.49467 7.75331 1.39798C7.69606 1.30446 7.58252 1.13399 7.37659 1.0358Z" /></svg>
      ))}
    </span>
  );
}

/** "Anxiety · 6 sessions" — whatever the review has; nothing when it has neither. */
const reviewMeta = (r) => [
  r.concern || null,
  Number.isFinite(r.sessions) && r.sessions > 0 ? `${r.sessions} ${r.sessions === 1 ? 'session' : 'sessions'}` : null,
].filter(Boolean).join(' · ');

/** Figma's ornament image (10183:9421, 123.345 x 18.935); the second one is flipped. */
function Ornament({ flip = false }) {
  return (
    <img
      className={clsx(s.ornament, flip && s.isFlipped)}
      src="/design/trust/ornament.png" alt="" aria-hidden="true" loading="lazy"
      width={123} height={19} style={{ width: 'var(--orn-w, 123.345px)', height: 'var(--orn-h, 18.935px)' }}
    />
  );
}

export default function Home({ initial = null, sections = null }) {
  const router = useRouter();
  const { user, isAuthenticated, isLoading: authLoading, isConfirming } = useAuth();
  // The server sends the list inside the page (lib/homeTherapists), so it is on screen
  // from the first paint; without it (server fetch failed) the browser fetches it.
  const [rows, setRows] = useState(() => (initial?.list ? applyTherapistOrder(initial.list, orderFromList(initial.order)) : []));
  const [order, setOrder] = useState(() => orderFromList(initial?.order));
  const [loadStatus, setStatus] = useState(initial?.list ? 'ready' : 'loading');
  /* Without a server copy, the list comes from the shared browser cache (lib/api
     useApi): /book-malayali-psychologists reads the same key, so going between the
     two asks koott-b once. The order is asked for alongside it. */
  const listRead = useApi(initial?.list ? null : publicApi.therapists.all);
  const orderRead = useRef(null);
  const status = loadStatus === 'loading' && listRead.error ? 'error' : loadStatus;
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const skinRef = useRef(null);
  const finderRef = useRef(null);
  const pinMarkRef = useRef(null);
  const sectionRef = useRef(null);
  const siteBarRef = useRef(null);
  const listH2Ref = useRef(null);
  const chipRowRef = useRef(null);
  const filtersRef = useRef(null);
  const listRef = useRef(null);
  // The sheet was opened by a pending "please log in" from /profile, so signing in goes there.
  const authFromProfile = useRef(false);
  const [followUp, setFollowUp] = useState(null);

  useEffect(() => {
    let off = false;
    if (initial?.list) {
      // The page can be older than the order's minute (it is rebuilt only when
      // visited). Past two minutes, fetch a fresh order and availability.
      if (initial.order && Date.now() - initial.at < 2 * 60 * 1000) return undefined;
      (async () => {
        const ord = await fetchTherapistOrder('default');
        if (off || !ord) return;
        setOrder(ord);
        setRows(applyTherapistOrder(initial.list, ord));
      })();
      return () => { off = true; };
    }
    if (!orderRead.current) orderRead.current = fetchTherapistOrder('default');
    return undefined;
  }, []);

  useEffect(() => {
    if (initial?.list) return undefined;
    const res = listRead.data;
    if (!res) return undefined;
    let off = false;
    if (!orderRead.current) orderRead.current = fetchTherapistOrder('default');
    orderRead.current.then((ord) => {
      if (off) return;
      try {
        const list = res?.data?.psychologists || res?.psychologists || (Array.isArray(res?.data) ? res.data : []) || [];
        setRows(applyTherapistOrder(list, ord));
        setOrder(ord);
        setStatus('ready');
      } catch (_) {
        setStatus('error');
      }
    });
    return () => { off = true; };
  }, [listRead.data]); // eslint-disable-line react-hooks/exhaustive-deps -- `initial` is fixed for the page's life

  /* The preloader (layout.js) holds on a first visit until the list is on screen.
     Once it has loaded (or failed), wait for the first cards' photos to decode —
     at most 1.5 s — then tell it to lift. */
  useEffect(() => {
    if (status === 'loading' || typeof window === 'undefined' || window.__koottReady) return undefined;
    let off = false;
    const ready = () => {
      if (off || window.__koottReady) return;
      window.__koottReady = true;
      try { performance.mark('koott-home-ready'); } catch (_) { /* old browser */ }
      window.dispatchEvent(new Event('koott:ready'));
    };
    const imgs = Array.from(document.querySelectorAll('[data-therapist-card] img')).slice(0, 4);
    const decoded = Promise.all(imgs.map((im) => (im.decode ? im.decode().catch(() => {}) : Promise.resolve())));
    const cap = new Promise((r) => { setTimeout(r, 1500); });
    requestAnimationFrame(() => { Promise.race([decoded, cap]).then(ready); });
    return () => { off = true; };
  }, [status]);

  /* The follow-up nudge (Figma 8087:4633). Keyed on the user, so it also comes up
     right after signing in from the login sheet here, without a reload. Clients
     only; a failure or `suggest: false` just means no sheet. Once closed it stays
     closed for the rest of the browser session. */
  const isClient = Boolean(user && user.role === 'client' && isAuthenticated?.());
  const userId = user?.id || null;
  useEffect(() => {
    if (!shouldAskFollowUp({ isClient, dismissed: isFollowUpDismissed() })) { setFollowUp(null); return undefined; }
    let off = false;
    (async () => {
      try {
        const data = followUpToShow(await clientApi.getFollowUp());
        if (!off && data) setFollowUp(data);
      } catch (_) {
        /* no suggestion: the sheet simply doesn't come up */
      }
    })();
    return () => { off = true; };
  }, [isClient, userId]);

  /* A signed-out visit to /profile/* lands here with `auth_error` set (profile/layout.js).
     The site header that used to read it is hidden on Home, so open the login sheet here;
     AuthModal shows the message and clears it. Signed in already: just drop it. */
  useEffect(() => {
    let pending = null;
    try { pending = localStorage.getItem(AUTH_ERROR_KEY); } catch (_) { return; }
    const action = pendingLoginAction({ loading: authLoading, signedIn: !!(user || isAuthenticated?.()), pending });
    if (action === 'clear') {
      try { localStorage.removeItem(AUTH_ERROR_KEY); } catch (_) { /* private mode */ }
    } else if (action === 'open') {
      authFromProfile.current = true;
      setAuthOpen(true);
    }
  }, [authLoading, user, isAuthenticated]);

  /* /?login=1 (old /staff-login links, signed-out dashboards, task links): open the
     Log In popup. The site header used to do this, but it is hidden on Home. ?next= is
     kept for staffDestination after sign-in; someone already signed in goes on to
     their dashboard, once koott-b has confirmed the kept profile (story 10.3: a
     dashboard that sent an ended session here would otherwise send it straight back).
     Mirrors KoottHeader. */
  useEffect(() => {
    if (authLoading || isConfirming) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('login') !== '1') return;
    try {
      const next = params.get('next');
      if (next) sessionStorage.setItem('koott_signin_next', next);
      else sessionStorage.removeItem('koott_signin_next');
    } catch (_) { /* storage blocked */ }
    params.delete('login'); params.delete('next');
    const rest = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
    if (user && isAuthenticated?.()) {
      const dest = staffDestination(user.role);
      if (dest) window.location.replace(dest);
      return;
    }
    authFromProfile.current = false;
    setAuthOpen(true);
  }, [authLoading, isConfirming, user, isAuthenticated]);

  /* The list in its booking view: the search's resting place at the top of the
     screen, where the band pins, so the first card sits right under the chips
     (bookingView, D2.6). One eased scroll straight there (D9.2): the band never
     moves on its own and the bar tucks with a transform, so nothing changes the
     layout on the way and there is no correction at the end. Reduced motion:
     there at once. */
  function scrollToBookingView() {
    const mark = pinMarkRef.current;
    if (!mark) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    scrollToY(
      bookingViewScrollY({ markDocY: mark.getBoundingClientRect().top + window.scrollY, pinnedTop: 0 }),
      { immediate: Boolean(reduce), duration: 1.1, easing: easeInOutCubic },
    );
  }

  const closeFollowUp = useCallback(() => {
    dismissFollowUp();
    setFollowUp(null);
  }, []);
  const bookAnother = useCallback(() => {
    closeFollowUp();
    // After the sheet unmounts, so the page can scroll again. Stop with the search at
    // the top of the screen, the list straight under it.
    requestAnimationFrame(() => scrollToBookingView());
  }, [closeFollowUp]);
  /* "Consult a therapist" (H3): a smooth scroll to the list in its booking view,
     the bar tucked and the search and chips at the top. A button, not a link, so
     the URL stays `/`. Focus goes to the list's heading without a second jump. */
  const toList = useCallback(() => {
    scrollToBookingView();
    listH2Ref.current?.focus({ preventScroll: true });
  }, []);
  const tz = useMemo(clientTimeZone, []);

  const cards = useMemo(() => rows.map(toListCard), [rows]);

  /* The filter's panes, the listing's own (D2.6, composites/TherapistFilters):
     Concerns from koott-b's Expertise vocabulary (+ Child & teen), Expertise from
     the listed therapists' roles and degrees, Approaches, the languages some
     listed therapist speaks, Availability, the price bands and Mode. An older
     server copy without `vocab` still has its Expertise vocabulary. */
  const vocab = initial?.vocab || null;
  const legacyExpertise = initial?.expertise || null;
  const panes = useMemo(
    () => buildFilterPanes(cards, vocab || { expertise: legacyExpertise }),
    [cards, vocab, legacyExpertise],
  );
  /* The laptop hero's quick picks (D10.3; heroQuick). */
  const quick = useMemo(
    () => quickPicks(HERO_SEARCH.quick, { concerns: concernsOf(panes, vocab || { expertise: legacyExpertise }), experts: browseExperts(expertsOf(), cards) }),
    [panes, vocab, legacyExpertise, cards],
  );
  const expertiseLabel = useMemo(() => labelsOf(panes.find((p) => p.id === 'expertise').options), [panes]);

  const visible = useMemo(() => cards.filter((c) => {
    const avail = order?.availability?.get(String(c.id)) || null;
    if (!matchesFilters({ ...c, availability: avail }, applied)) return false;
    // Search covers the name, the role, what they help with ("anxiety", "sleep"…) and
    // their Expertise (lib/filters/searchMatch, shared with the listing).
    return matchesSearch(c, query, expertiseLabel);
  }), [cards, applied, query, order, expertiseLabel]);

  const promiseAt = status === 'ready' ? promiseIndex(visible.length) : -1;

  /* D11.5: HOME_BATCH at first; "View all therapists" brings the next batch in
     place until all are shown. A new search or filter starts over. The newest
     batch rises in (km-rise), a little after one another. */
  const listKey = `${JSON.stringify(applied)}|${query}`;
  const [paging, setPaging] = useState({ key: listKey, shown: HOME_BATCH, from: -1 });
  if (paging.key !== listKey) setPaging({ key: listKey, shown: HOME_BATCH, from: -1 });
  const shown = paging.key === listKey ? paging.shown : HOME_BATCH;
  const arriveFrom = paging.key === listKey ? paging.from : -1;
  const focusFrom = useRef(-1);
  const showMore = () => {
    focusFrom.current = shown;
    setPaging({ key: listKey, shown: shown + HOME_BATCH, from: shown });
  };
  /* Keyboard focus moves to the first new card's first link (the button may
     have turned into the listing's link), without a jump. */
  useEffect(() => {
    if (focusFrom.current < 0) return;
    const card = listRef.current?.querySelectorAll('[data-therapist-card]')[focusFrom.current];
    focusFrom.current = -1;
    card?.querySelector('a[href]')?.focus({ preventScroll: true });
  }, [shown]);
  const drawn = useMemo(() => withConcernTags(visible.slice(0, shown), panes), [visible, shown, panes]);

  // TherapistFilters sends filter_applied (one per changed pane, as on the listing).
  const applyFilters = (next) => {
    setApplied(next);
    setHomeFilters(next);
  };
  /* A pick in the search overlay (D9.3): a concern or an expert is the filter,
     typed text the search (`applied` left out: the filters stay). The list then
     opens in its booking view, as "Consult a therapist" does. */
  const searchPicked = ({ applied: next, query: q = '' }) => {
    if (next) applyFilters(next);
    setQuery(q);
    requestAnimationFrame(() => scrollToBookingView());
  };
  const clearAll = () => {
    setQuery('');
    if (isEmptySelection(applied)) return;
    const changed = Object.keys(applied);
    applyFilters({});
    changed.forEach((id) => track('filter_applied', { filter: id, value: 'Any' }));
  };

  /* The booking view (D2.3, H3; lib: ./bookingView). Once the search has come up
     to the bar, the bar slides up out of sight; the search and chips, plain
     sticky, go on with the page and pin when they reach the top (D9.2); above
     that line, the bar comes back. Only the bar's transform moves
     (Home.module.css), and the state is written straight
     onto the elements (data-tucked, data-pinned), so scrolling never re-renders
     the cards. One read per frame at most. The bar tucks a little ahead of the
     line, more on a fast flick, and quicker, so the chips never pass under it
     (D9.3; bookingView tuckLead / tuckDuration). */
  useEffect(() => {
    const bar = siteBarRef.current;
    const band = finderRef.current;
    const mark = pinMarkRef.current;
    const section = sectionRef.current;
    if (!bar || !band || !mark || !section) return undefined;
    let frame = 0;
    let on = null;
    let onLead = 0;
    let lastY = window.scrollY;
    let lastT = 0;
    const set = (next, duration = null) => {
      if (next === on) return;
      on = next;
      // The tuck's length for this speed (tuckDuration); back to the drawer's own on the way back.
      if (next && duration != null) bar.style.transitionDuration = `${duration}ms`;
      else bar.style.removeProperty('transition-duration');
      bar.toggleAttribute('data-tucked', next);
      // A tucked bar is out of sight: out of the tab order and the reading order too.
      bar.toggleAttribute('inert', next);
      band.toggleAttribute('data-pinned', next);
    };
    const measure = () => {
      frame = 0;
      // How fast the page is going down (px per ms); 0 at rest, going up, or after a pause.
      const now = performance.now();
      const y = window.scrollY;
      const dt = now - lastT;
      const speed = lastT && dt > 0 && dt < 100 ? Math.max(0, (y - lastY) / dt) : 0;
      lastY = y;
      lastT = now;
      const m = {
        markTop: mark.getBoundingClientRect().top,
        sectionBottom: section.getBoundingClientRect().bottom,
        barHeight: bar.offsetHeight,
        pinHeight: band.offsetHeight,
      };
      if (!on) {
        // Tuck a little ahead, more the faster it goes (bookingView tuckLead, D9.3).
        const lead = tuckLead(speed);
        if (isBookingView({ ...m, lead })) {
          onLead = lead;
          set(true, tuckDuration({ markTop: m.markTop, barHeight: m.barHeight, speed }));
        } else set(false);
        return;
      }
      // While it keeps going down it stays tucked; at rest or going up, the bar
      // comes back once the search is below its lower edge again.
      set(isBookingView({ ...m, lead: speed > 0 ? Math.max(onLead, tuckLead(speed)) : TUCK_SLACK }));
    };
    // Once the page stops, one more look at rest (speed 0).
    let settle = 0;
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
      clearTimeout(settle);
      settle = setTimeout(() => { if (!frame) frame = requestAnimationFrame(measure); }, 150);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      clearTimeout(settle);
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  /* The band folds past the pin and opens going back up (D11.5, lib/useFinderFold). */
  useFinderFold({ band: finderRef, mark: pinMarkRef, row: chipRowRef });

  /* A review's "2 weeks ago" comes from the visitor's clock, so only once
     hydrated (lib/useHydrated): the server's day is not the browser's. */
  const hydrated = useHydrated();
  /* The hero's version (D11.2, lib/heroSeason): in the Christmas season a light
     snow falls over the page. Known only after mount (the clock is the visitor's). */
  const heroTheme = useHeroTheme();
  const reviews = Array.isArray(initial?.reviews) ? initial.reviews : [];

  // This page hides the site header, so the menu and the Log In popup live here.
  const signedInClient = Boolean(isAuthenticated?.() && user?.role === 'client');
  const logIn = () => {
    if (signedInClient) router.push('/profile/sessions');
    else { authFromProfile.current = false; setAuthOpen(true); }
  };
  /* The laptop bar's "Book a session" (D10.3, Figma 10759:5630) is the laptop's
     "Consult a therapist": the same smooth scroll to the list's booking view. */
  const bar = (
    <TopBar
      onMenu={() => setMenuOpen(true)}
      onLogIn={logIn}
      signedInClient={signedInClient}
      action={{ label: 'Book a session', onClick: toList }}
      className={s.topbar}
    />
  );
  /* The laptop hero's search (D10.3) opens the list's own search overlay (one
     overlay, composites/TherapistSearch); its quick picks apply what the overlay
     would for the same pick, then open the booking view. */
  const openSearch = () => finderRef.current?.querySelector('[data-search-trigger]')?.click();

  return (
    <div className={clsx(s.root, homeFontVariables)}>
      <div className={s.page} data-k-skin="dec12" ref={skinRef} data-k-sticky-page="">

        {/* ───────────────── bar, hero and trust badges (D2.5, 10699:12890) ───────────────── */}
        <header className={s.siteBar} ref={siteBarRef}>{bar}</header>
        <HomeHero onConsult={toList} onSearch={openSearch} quick={quick} onQuick={searchPicked} />
        {heroTheme === 'christmas' && <Snowfall />}
        <TrustBadges />

        {/* ───────────────── therapists (D2.3) ───────────────── */}
        <section className={s.listSection} id="therapists" ref={sectionRef} aria-labelledby="home-list">
          {/* The list's heading (H1: a visible h2; Figma 10647:11386). */}
          <h2 className={s.listH2} id="home-list" ref={listH2Ref} tabIndex={-1}>{HOME_LIST_H2}</h2>
          {/* Where the search rests in the page (bookingView reads it). */}
          <div className={s.pinMark} ref={pinMarkRef} aria-hidden="true" />
          {/* The search and chips (10647:11388): sticky, pinned in the booking view. */}
          <div className={s.finder} ref={finderRef}>
            <div className={s.finderSearch}>
              {/* The search pill (Figma 10647:11391, F3's hint) opens the search
                  overlay (D9.3, composites/TherapistSearch, shared with the listing). */}
              <TherapistSearch
                cards={cards}
                panes={panes}
                vocab={vocab || { expertise: legacyExpertise }}
                query={query}
                hint={<RotatingHint />}
                onSubmit={searchPicked}
                getPortalContainer={() => skinRef.current}
                triggerClassName={s.search}
                textClassName={s.searchText}
                icon={<SearchGlyph />}
              />
              {/* Folded (Figma 10707:13454): the round button opens the filter sheet. */}
              <FilterButton
                className={s.foldButton}
                active={!isEmptySelection(applied)}
                onPress={() => filtersRef.current?.open()}
              />
            </div>
            {/* The one therapist filter (D2.6): the listing's chips, sheet and panes. */}
            <TherapistFilters
              panes={panes}
              applied={applied}
              onApply={applyFilters}
              getPortalContainer={() => skinRef.current}
              className={s.chipRow}
              ref={filtersRef}
              rowRef={chipRowRef}
            />
          </div>

          {/* The cards. */}
          <div className={s.list} ref={listRef}>
            {/* Crisis concern applied: the helpline first, as on the listing. */}
            {appliesCrisis(applied) ? <CrisisHelp className={s.help} /> : null}
            {status === 'loading' && <CardListSkeleton count={3} />}
            {status === 'error' && <p className={s.note}>We couldn’t load the therapists just now. Please refresh to try again.</p>}
            {status === 'ready' && visible.length === 0 && (
              <p className={s.note} data-home-empty="">
                {query.trim() ? `No therapist matches “${query.trim()}” here.` : 'No therapist matches these filters yet.'}
                {' '}
                <button type="button" className={s.noteLink} onClick={clearAll}>Show everyone</button>
              </p>
            )}
            {drawn.map((c, i) => (
              <Fragment key={c.id}>
                <TherapistCard
                  therapist={c}
                  className={clsx(s.listCard, arriveFrom >= 0 && i >= arriveFrom && 'km-rise')}
                  style={arriveFrom >= 0 && i >= arriveFrom ? { animationDelay: `${ARRIVE_DELAYS[Math.min(i - arriveFrom, ARRIVE_DELAYS.length - 1)]}ms` } : undefined}
                  tagOffset={i}
                  hint={i === 0}
                  nextAt={order?.nextAt?.get(String(c.id)) || null}
                  slotsOnDay={order?.slotsOnDay?.get(String(c.id)) ?? null}
                  profileHref={profileHref(c)}
                  bookHref={bookHref(c)}
                />
                {/* The refund promise, after the 3rd card (Figma 10699:13192). */}
                {i === promiseAt && <PromiseCard className={s.promise} />}
              </Fragment>
            ))}
            {/* Figma's "View all therapists": the next batch while there is more,
                then the listing (with what is applied). */}
            {status === 'ready' && visible.length > shown && (
              <button type="button" className={s.viewall} onClick={showMore} data-home-more="">View all therapists</button>
            )}
            {status === 'ready' && visible.length > 0 && visible.length <= shown && (
              <Link className={s.viewall} href={listingHref(applied)}>View all therapists</Link>
            )}
          </div>
        </section>

        {/* ───────────────── not sure who to choose? (SEO item c) ───────────────── */}
        <WhatsAppBand />

        {/* ───────────────── why people trust Koott ───────────────── */}
        <section className={s.trust}>
          <div className={s.trustPanel}>
            <div className={s.trustHead}>
              <h2 className={s.trustHeading}>Why people trust Koott</h2>
              <Ornament />
            </div>
            <div className={s.trustPoints}>
              {TRUST_POINTS.map((t) => (
                <div className={s.point} key={t.title}>
                  <span className={s.pointTile} aria-hidden="true">
                    <svg viewBox="0 0 20 20">{t.icon}</svg>
                    <Image className={s.pointIcon} src={`/design/home-desktop/${t.desktopIcon}.svg`} alt="" width={29} height={29} style={{ width: 28.8, height: 28.8 }} unoptimized />
                  </span>
                  <span className={s.pointText}>
                    <span className={s.pointTitle}>{t.title}</span>
                    <span className={s.pointBody}>{t.body}</span>
                  </span>
                </div>
              ))}
            </div>
            {/* The trust numbers (Figma 10640:9656), from homeContent HOME_STATS. */}
            <ul className={s.trustStats}>
              {statsFor('trust').map((st) => (
                <li className={s.trustStat} key={st.id}>
                  <span className={s.trustValue}>
                    {st.mark === 'google' && (
                      <Image className={s.trustMark} src="/design/home4/google-g.webp" alt="Google" width={30} height={30} />
                    )}
                    {st.value}
                    {st.tag && <span className={s.trustTag}>{st.tag}</span>}
                  </span>
                  <span className={s.trustLabel}>{st.label}</span>
                </li>
              ))}
            </ul>
            {reviews.length > 0 && (
              <>
                <Ornament flip />
                <div className={s.reviews} data-home-reviews="">
                  {reviews.map((r) => {
                    const when = hydrated ? relativeDate(r.reviewedOn) : null;
                    const meta = reviewMeta(r);
                    return (
                      <article className={s.review} key={r.id}>
                        <span className={s.reviewTop}>
                          <Stars rating={r.rating} />
                          {when && <span className={s.reviewWhen}>{when}</span>}
                        </span>
                        <p className={s.reviewText}>{`“${r.quote}”`}</p>
                        {(r.initials || meta) && (
                          <span className={s.reviewBy}>
                            {r.initials && <span className={s.reviewAvatar} aria-hidden="true">{r.initials.replace(/[^A-Z]/g, '').slice(0, 2)}</span>}
                            {r.initials && <span className={s.reviewName}>{r.initials}</span>}
                            {meta && <span className={s.reviewMeta}>{meta}</span>}
                          </span>
                        )}
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>

        {/* ───────────────── recognised by (H7) ───────────────── */}
        <RecognisedBy />

        {/* ───────────────── our services (H5) ───────────────── */}
        <OurServices prices={sections?.prices} />

        {/* ───────────────── your first session ───────────────── */}
        <FirstSession />

        {/* ───────────────── about Koott ───────────────── */}
        <AboutCard />

        {/* ───────────────── latest articles ───────────────── */}
        <LatestArticles articles={sections?.articles} />

        {/* ───────────────── FAQ with categories ───────────────── */}
        <HomeFaq />

        {/* ───────────────── take the first step: over the footer ───────────────── */}
        <HomeCta />
      </div>

      {/* The site menu (story 2.1): its Log in opens Home's own login sheet below. */}
      <SiteMenu isOpen={menuOpen} onOpenChange={setMenuOpen} onLogIn={logIn} />
      {/* No reload after signing in here: Home follows useAuth, so the button turns
          into "My sessions" and the follow-up sheet comes up in place. Staff still go
          to their dashboard, which AuthModal would otherwise do after its reload. */}
      {authOpen && (
        <AuthModal
          open={authOpen}
          onClose={() => {
            authFromProfile.current = false;
            setAuthOpen(false);
            try { localStorage.removeItem(AUTH_ERROR_KEY); } catch (_) { /* private mode */ }
          }}
          preventReload
          onAuthSuccess={(signedIn) => {
            setAuthOpen(false);
            const fromProfile = authFromProfile.current;
            authFromProfile.current = false;
            const dashboard = staffDestination(signedIn?.role);
            if (dashboard) router.push(dashboard);
            else if (fromProfile) router.push('/profile');
          }}
        />
      )}
      {followUp && !authOpen && (
        <FollowUpSheet data={followUp} tz={tz} onClose={closeFollowUp} onBookAnother={bookAnother} />
      )}
    </div>
  );
}
