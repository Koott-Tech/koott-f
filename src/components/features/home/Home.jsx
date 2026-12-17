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
 * Blocks, top to bottom:
 *   hero          cream, the bar (menu · logo · Log In), "Find your calm with
 *                 koott", three trust stats; the page's one h1 is the Malayalam
 *                 line, visually hidden
 *   finder        "Search for therapists" and the FilterChipRow; once scrolled
 *                 past, a fixed copy of the bar and the search follows the page:
 *                 with the chips while scrolling up, with a round filter button
 *                 while scrolling down
 *   therapists    a card per therapist, soonest free time first; View all therapists
 *   help          WhatsApp
 *   trust         cream panel, points, two numbers, curated reviews (koott-b 3.13)
 *   how it works  three steps
 *   fit           "Is online therapy right for me?"
 *   FAQ           four questions
 *   CTA           green card, half over the footer (PageShell footerOverlap)
 *
 * What it asks the server for (src/app/page.js, lib/homeTherapists): the list,
 * the card order (next free start, slots that day, availability), the Expertise
 * vocabulary and the curated reviews. Search and filters narrow the list in the
 * browser; the URL stays `/`. Applied filters are kept in page state and shared
 * through lib/filters/homeFilters (readHomeFilters) for "View all therapists" (4.1).
 * A signed-in client is also asked about (/clients/follow-up).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { scrollToY } from '@/lib/smoothScroll';
import Link from 'next/link';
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
import { nextIstDays } from '@/lib/nextAvailable';
import {
  dismissFollowUp, followUpToShow, isFollowUpDismissed, shouldAskFollowUp,
} from '@/lib/followUp';
import { therapistSlug } from '@/components/TherapistProfile';
import { profileSlug } from '@/lib/therapistSlug';
import { useAuth } from '@/contexts/AuthContext';
import AuthModal from '@/components/AuthModal';
import { AUTH_ERROR_KEY, pendingLoginAction } from '@/lib/clientJourney';
import { staffDestination } from '@/lib/staffRoles';
import { TherapistCard } from '@/components/composites/TherapistCard';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet, countIn, isEmptySelection } from '@/components/composites/FilterSheet';
import { Button } from '@/components/primitives/Button';
import { PRICE_BANDS } from '@/lib/filters/priceBands';
import { AVAILABILITY_OPTIONS, expertiseOptions, languageOptions, matchesFilters } from '@/lib/filters/therapistFilters';
import { setHomeFilters } from '@/lib/filters/homeFilters';
import { SiteMenu } from '@/components/site/SiteMenu';
import { CardListSkeleton } from '@/components/skeletons/Skeletons';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { CANCELLATION_RULE, REFUND_RULE } from '@/lib/policy';
import FollowUpSheet from './FollowUpSheet';
import s from './Home.module.css';
import { Logo } from '@/components/primitives/Logo';

const ART = '/design/home2';
const FIT = '/design/home3';

/* The page has been scrolled past the finder this far (px) before the fixed bar comes. */
const BAR_FROM = 64;
/* How far (px) the page has to move one way before the bar reacts, so a hand
   resting on a trackpad or a small bounce never flips it. */
const DIR_SLACK = 12;

// The care team's WhatsApp, the same number the client dashboard uses.
const CARE_WHATSAPP = SUPPORT_WHATSAPP; // lib/contact

/* The chips, in the Figma's order, and the sheet's rail labels. */
const CHIPS = [
  { id: 'expertise', label: 'Expertise', pane: 'Expertise' },
  { id: 'language', label: 'Language', pane: 'Languages' },
  { id: 'availability', label: 'Availability', pane: 'Availability' },
  { id: 'price', label: 'Price', pane: 'Price' },
];

/* The hero's three trust stats (Figma 7858:79928). Icons drawn here, filled with
   the khaki the frame uses. */
const HERO_STATS = [
  {
    label: ['Expert', 'Clinicians only'],
    icon: (
      <>
        <circle cx="10" cy="8" r="6" />
        <path d="m6.2 12.6-2 4.4 2.6-.5 1.2 2.3 1.6-4.2M13.8 12.6l2 4.4-2.6-.5-1.2 2.3-1.6-4.2" />
        <path className={s.statCut} d="m10 4.6 1 2.1 2.3.3-1.7 1.6.4 2.3-2-1.1-2 1.1.4-2.3-1.7-1.6 2.3-.3 1-2.1Z" />
      </>
    ),
  },
  {
    label: ['Trusted by', '100k+ users'],
    icon: <path d="M10 17.2c-.3 0-.6-.1-.8-.3C5.4 13.6 2.5 11 2.5 7.6 2.5 5.3 4.3 3.5 6.6 3.5c1.4 0 2.6.7 3.4 1.7.8-1 2-1.7 3.4-1.7 2.3 0 4.1 1.8 4.1 4.1 0 3.4-2.9 6-6.7 9.3-.2.2-.5.3-.8.3Z" />,
  },
  {
    label: ['32k+ Sessions', 'completed'],
    icon: (
      <>
        <path d="M4.5 2.5h7.2c.7 0 1.3.6 1.3 1.3v4.4a5 5 0 0 0-3.6 8.3H4.5c-.7 0-1.3-.6-1.3-1.3V3.8c0-.7.6-1.3 1.3-1.3Z" />
        <circle cx="13.6" cy="13.4" r="4.1" />
        <path className={s.statCut} d="M13.6 11.4v2.2l1.4.9" strokeWidth="1.2" strokeLinecap="round" fill="none" />
      </>
    ),
  },
];

// Figma "Trust" in 7858:79928 (10183:9417). Words kept from 3.1 except the first point's title;
// the icons are Figma's solid shield-tick, lock-01 and translate-01.
const TRUST_POINTS = [
  {
    title: 'Expert clinical care',
    body: 'Qualified and checked by our clinical team.',
    icon: <path fillRule="evenodd" clipRule="evenodd" d="M9.76186 0.907025C9.91995 0.884182 10.0805 0.884182 10.2386 0.907025C10.4208 0.933352 10.5903 0.997397 10.7249 1.04825L10.761 1.06185L15.338 2.77811C15.8528 2.97032 16.305 3.13912 16.6531 3.44597C16.9577 3.71441 17.1924 4.05298 17.3368 4.43244C17.5018 4.8662 17.5011 5.34879 17.5003 5.89833L17.5002 9.99989C17.5002 12.3554 16.2191 14.3192 14.8343 15.7619C13.4403 17.2142 11.8452 18.24 11.0018 18.7321L10.9677 18.7521C10.8137 18.8425 10.614 18.9598 10.3497 19.0165C10.1335 19.0628 9.86697 19.0628 9.65075 19.0165C9.38649 18.9598 9.18671 18.8425 9.0328 18.7521L8.99864 18.7321C8.15522 18.24 6.56019 17.2142 5.1661 15.7619C3.7813 14.3192 2.50022 12.3554 2.50022 9.99989L2.50011 5.89833C2.49931 5.3488 2.49861 4.8662 2.66367 4.43244C2.80806 4.05298 3.0427 3.71441 3.34729 3.44597C3.69548 3.13912 4.1476 2.97032 4.66242 2.77811L9.23945 1.06185L9.27552 1.04825C9.41014 0.997398 9.57967 0.933352 9.76186 0.907025ZM13.5061 8.08926C13.8316 7.76382 13.8316 7.23618 13.5061 6.91074C13.1807 6.58531 12.6531 6.58531 12.3276 6.91074L9.16687 10.0715L8.08946 8.99408C7.76402 8.66864 7.23638 8.66864 6.91095 8.99408C6.58551 9.31952 6.58551 9.84715 6.91095 10.1726L8.57761 11.8393C8.90305 12.1647 9.43069 12.1647 9.75613 11.8393L13.5061 8.08926Z" />,
  },
  {
    title: 'Only you and your therapist',
    body: 'What you share stays between you two.',
    icon: <path fillRule="evenodd" clipRule="evenodd" d="M5 6.66667C5 3.90524 7.23858 1.66667 10 1.66667C12.7614 1.66667 15 3.90524 15 6.66667V7.62527C15.2355 7.67688 15.4615 7.75202 15.68 7.86331C16.3072 8.18289 16.8171 8.69283 17.1367 9.32003C17.3428 9.72448 17.4249 10.1551 17.4632 10.6235C17.5 11.0745 17.5 11.6281 17.5 12.2989V13.5344C17.5 14.2052 17.5 14.7589 17.4632 15.2099C17.4249 15.6783 17.3428 16.1089 17.1367 16.5133C16.8171 17.1405 16.3072 17.6504 15.68 17.97C15.2755 18.1761 14.8449 18.2582 14.3765 18.2965C13.9255 18.3334 13.3719 18.3333 12.7011 18.3333H7.29894C6.62812 18.3333 6.07448 18.3334 5.62348 18.2965C5.15506 18.2582 4.72448 18.1761 4.32003 17.97C3.69283 17.6504 3.18289 17.1405 2.86331 16.5133C2.65724 16.1089 2.5751 15.6783 2.53683 15.2099C2.49998 14.7589 2.49999 14.2052 2.5 13.5344V12.2989C2.49999 11.6281 2.49998 11.0745 2.53683 10.6235C2.5751 10.1551 2.65724 9.72448 2.86331 9.32003C3.18289 8.69283 3.69283 8.18289 4.32003 7.86331C4.53845 7.75202 4.76449 7.67688 5 7.62527V6.66667ZM13.3333 6.66667V7.50135H6.66667V6.66667C6.66667 4.82572 8.15905 3.33333 10 3.33333C11.8409 3.33333 13.3333 4.82572 13.3333 6.66667ZM10.8333 12.0833C10.8333 11.6231 10.4602 11.25 10 11.25C9.53976 11.25 9.16667 11.6231 9.16667 12.0833V13.75C9.16667 14.2102 9.53976 14.5833 10 14.5833C10.4602 14.5833 10.8333 14.2102 10.8333 13.75V12.0833Z" />,
  },
  {
    title: 'In your language',
    body: 'Malayalam, English and more.',
    icon: <><path d="M7.49998 2.5C7.49998 2.03976 7.12688 1.66667 6.66665 1.66667C6.20641 1.66667 5.83331 2.03976 5.83331 2.5V3.33333H1.66665C1.20641 3.33333 0.833314 3.70643 0.833314 4.16667C0.833314 4.6269 1.20641 5 1.66665 5H8.56593C8.17812 6.64558 7.52632 8.16394 6.6467 9.51082C5.90559 8.81513 5.27709 7.98704 4.93428 7.17567C4.75516 6.75172 4.26627 6.55325 3.84232 6.73237C3.41837 6.91149 3.2199 7.40038 3.39902 7.82433C3.86047 8.9165 4.68384 9.98413 5.64565 10.8546C4.46033 12.2554 2.9922 13.4107 1.29579 14.2537C0.883638 14.4586 0.715565 14.9587 0.920385 15.3709C1.12521 15.783 1.62536 15.9511 2.03751 15.7463C3.9676 14.7871 5.63241 13.4674 6.96963 11.8698C7.30862 12.0865 7.65192 12.2741 7.9918 12.4268C8.41162 12.6154 8.90484 12.428 9.09346 12.0082C9.28207 11.5884 9.09464 11.0951 8.67483 10.9065C8.44154 10.8017 8.20537 10.6753 7.97049 10.5308C9.06106 8.89132 9.84611 7.02473 10.2735 5H11.6666C12.1269 5 12.5 4.6269 12.5 4.16667C12.5 3.70643 12.1269 3.33333 11.6666 3.33333H9.59707C9.58721 3.33316 9.57737 3.33316 9.56756 3.33333H7.49998V2.5Z" /><path fillRule="evenodd" clipRule="evenodd" d="M14.2936 7.75672C13.9502 7.59089 13.5498 7.59089 13.2064 7.75672C12.9077 7.90097 12.7457 8.15232 12.6653 8.28758C12.581 8.42929 12.4945 8.61019 12.4096 8.78789L10.0166 13.7914C10.0112 13.8021 10.006 13.8129 10.0011 13.8238L8.41488 17.1404C8.21631 17.5556 8.39191 18.0532 8.80711 18.2517C9.22231 18.4503 9.71986 18.2747 9.91844 17.8595L11.286 15H16.2139L17.5815 17.8595C17.7801 18.2747 18.2777 18.4503 18.6929 18.2517C19.1081 18.0532 19.2837 17.5556 19.0851 17.1404L17.4989 13.8238C17.494 13.8129 17.4888 13.8021 17.4834 13.7914L15.0904 8.78789C15.0055 8.61022 14.919 8.42928 14.8347 8.28758C14.7542 8.15232 14.5923 7.90097 14.2936 7.75672ZM13.75 9.84807L15.4168 13.3333H12.0831L13.75 9.84807Z" /></>,
  },
];

const FAQS = [
  {
    q: 'How much does a session cost?',
    a: 'Each therapist sets their own price. You see it before you pay. Packs of 3 cost less per session.',
  },
  {
    q: 'Can I reschedule or cancel?',
    a: `Yes. Move or cancel a session from your account. ${CANCELLATION_RULE} ${REFUND_RULE} Closer to the time, our care team settles it with you.`,
  },
  {
    q: 'Will anyone else know?',
    a: 'No. What you say stays between you and your therapist. Nobody else at Koott reads your session notes, and we never tell anyone you booked.',
  },
  {
    q: 'What if my therapist isn’t the right fit?',
    a: 'Tell us and we will move you to someone else. You can switch therapist from your account up to 24 hours before a session, and the sessions left in your pack come with you.',
  },
];

const STEPS = [
  { n: 'STEP 1', title: 'Choose a therapist', body: 'Filter by concern, language and price.', visual: 'faces' },
  { n: 'STEP 2', title: 'Pick a time', body: 'Book a slot that suits you, in your time zone.', visual: 'days' },
  { n: 'STEP 3', title: 'Start talking', body: 'Video, audio or chat. Your therapist checks in between sessions.', visual: 'video' },
];

/* "Is online therapy right for me?" (new in 7858:79928). */
const FIT_CARDS = [
  {
    key: 'good',
    title: 'A good fit if you',
    art: `${FIT}/fit-good.png`,
    items: [
      'Feel anxious, low or stuck most days',
      'Are going through a breakup, a move or a job change',
      'Are caring for parents or a child and running on empty',
      'Want to talk to someone outside your circle, in your language',
    ],
  },
  {
    key: 'inPerson',
    title: 'Better in person if you',
    art: `${FIT}/fit-in-person.png`,
    items: [
      'Are thinking about ending your life',
      'Need urgent medical care',
      'Have symptoms that make daily life feel unsafe',
    ],
  },
];

// Slugs ("bipolar-disorder") become "Bipolar Disorder"; labels already written out
// ("Anxiety and stress", from the imported profiles) are kept as they are.
const titleCase = (v) => (/[A-Z ]/.test(String(v || '')) ? String(v) : String(v || '')
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, (c) => c.toUpperCase())
  .replace(/\bAdhd\b/i, 'ADHD')
  .replace(/\bOcd\b/i, 'OCD'));

function SearchGlyph() {
  return (
    <svg className={s.searchIcon} viewBox="0 0 20 20" aria-hidden="true">
      <path d="m17.5 17.5-2.9-2.9m1.57-3.77a5.33 5.33 0 1 1-10.67 0 5.33 5.33 0 0 1 10.67 0Z" />
    </svg>
  );
}

/** The search pill. Two on the page (in the finder and in the fixed bar), one query. */
function Search({ query, onQuery }) {
  return (
    <label className={s.search}>
      <SearchGlyph />
      <input
        type="search"
        className="ph-no-capture"
        value={query}
        placeholder="Search for therapists"
        aria-label="Search for a therapist or a concern"
        onChange={(e) => onQuery(e.target.value)}
      />
    </label>
  );
}

/** The bar: menu · logo · (laptop links) · Log In. Drawn in the hero and in the fixed bar. */
function Bar({ onMenu, onLogIn, signedInClient }) {
  return (
    <div className={s.topbar}>
      <button type="button" className={s.burger} onClick={onMenu} aria-label="Menu">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5h18M3 15.5h18" /></svg>
      </button>
      <Link href="/" className={s.logo} aria-label="Koott home">
        <Logo size="bar" label="" />
      </Link>
      {/* The Figma is phone-only: on a laptop the menu's main links sit in the bar. */}
      <nav className={s.nav} aria-label="Main">
        <a href="#therapists">Find a therapist</a>
        <a href="#how">How it works</a>
        <Link href="/blog">Blog</Link>
        <Link href="/about-us">About Koott</Link>
      </nav>
      {/* Figma writes "Log In"; the name stays "Log in" (the login journeys' and
          the site header's), which a screen reader says the same way. */}
      <button type="button" className={s.login} onClick={onLogIn} aria-label={signedInClient ? undefined : 'Log in'}>
        {signedInClient ? 'My sessions' : 'Log In'}
      </button>
    </div>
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
      width={123} height={19} style={{ width: 123.345, height: 18.935 }}
    />
  );
}

export default function Home({ initial = null }) {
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
  const [sheet, setSheet] = useState({ open: false, on: null });
  const [openFaq, setOpenFaq] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const skinRef = useRef(null);
  const finderRef = useRef(null);
  const floatRef = useRef(null);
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

  const closeFollowUp = useCallback(() => {
    dismissFollowUp();
    setFollowUp(null);
  }, []);
  const bookAnother = useCallback(() => {
    closeFollowUp();
    // After the sheet unmounts, so the page can scroll again. Stop with the search at
    // the top of the screen, the list straight under it.
    requestAnimationFrame(() => {
      const mark = finderRef.current;
      if (!mark) return;
      scrollToY(mark.getBoundingClientRect().top + window.scrollY);
    });
  }, [closeFollowUp]);
  const tz = useMemo(clientTimeZone, []);

  const cards = useMemo(() => rows.map((p) => {
    const tags = Array.isArray(p.area_of_expertise) ? p.area_of_expertise : [];
    return {
      id: p.id,
      slug: therapistSlug(p),
      pageSlug: profileSlug(p), // its /service-page URL (the live slug where it has one)
      name: p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
      role: p.designation || p.specialist_category || '',
      photo: p.cover_image_url || p.profile_picture_url || null,
      voice: p.voice_intro_url || null,
      years: Number(p.experience_years) || 0,
      price: Number(p.individual_session_price || p.price) || 0,
      languages: Array.isArray(p.languages) && p.languages.length ? p.languages : ['Malayalam', 'English'],
      tags: tags.map(titleCase),
      rawTags: tags.map((x) => String(x).toLowerCase()),
      expertise: Array.isArray(p.expertise) ? p.expertise.map(String) : [],
    };
  }), [rows]);

  /* The filter sheet's panes: Expertise from koott-b's vocabulary (3.13), the
     languages some listed therapist speaks, Availability, the fixed price bands. */
  const panes = useMemo(() => {
    const expertise = expertiseOptions(initial?.expertise, cards);
    const panesBy = {
      expertise,
      language: languageOptions(cards),
      availability: AVAILABILITY_OPTIONS,
      price: PRICE_BANDS.map(({ value, label }) => ({ value, label })),
    };
    return CHIPS.map((c) => ({ id: c.id, label: c.pane, options: panesBy[c.id] }));
  }, [cards, initial?.expertise]);
  const expertiseLabel = useMemo(() => new Map(panes[0].options.map((o) => [o.value, o.label.toLowerCase()])), [panes]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.filter((c) => {
      const avail = order?.availability?.get(String(c.id)) || null;
      if (!matchesFilters({ ...c, availability: avail }, applied)) return false;
      if (!q) return true;
      // Search covers the name, the role, what they help with ("anxiety", "sleep"…) and their Expertise.
      return c.name.toLowerCase().includes(q)
        || c.role.toLowerCase().includes(q)
        || c.rawTags.some((x) => x.replace(/-/g, ' ').includes(q))
        || c.expertise.some((x) => (expertiseLabel.get(x) || x.replace(/-/g, ' ')).includes(q));
    });
  }, [cards, applied, query, order, expertiseLabel]);

  const chips = CHIPS.map((c) => ({ id: c.id, label: c.label, count: countIn(applied, c.id) }));
  const filtered = !isEmptySelection(applied);
  const openSheet = (on) => setSheet({ open: true, on });
  const applyFilters = (next, changed) => {
    setApplied(next);
    setHomeFilters(next);
    // One event per changed category (the same event the listing sends).
    changed.forEach((id) => track('filter_applied', { filter: id, value: (next[id] || []).join(',') }));
  };
  const clearAll = () => {
    setQuery('');
    if (filtered) applyFilters({}, Object.keys(applied));
  };

  /* The fixed bar follows the list the way the design draws it (7858:80302 →
     8036:30214). Once the finder has scrolled away:
       scrolling up    the bar, the search and the chips
       scrolling down  the bar and the search with a round filter button
       near the top    nothing fixed: the finder rests where it is
     Everything moves by transform and opacity, and the state is written straight
     onto the element (data-bar), so scrolling never re-renders the cards. One
     read per frame at most. */
  useEffect(() => {
    const bar = floatRef.current;
    const mark = finderRef.current;
    if (!bar || !mark) return undefined;
    const chipsRow = bar.querySelector('[data-float-chips]');
    const filterBtn = bar.querySelector('[data-float-filter]');
    let frame = 0;
    let state = '';
    let lastY = window.scrollY;
    let travel = 0; // px moved against the current direction
    let dir = 'down';
    const set = (next) => {
      if (next === state) return;
      state = next;
      bar.dataset.bar = next;
      const shown = next !== 'rest';
      bar.toggleAttribute('inert', !shown);
      bar.setAttribute('aria-hidden', shown ? 'false' : 'true');
      chipsRow?.toggleAttribute('inert', next !== 'up');
      filterBtn?.toggleAttribute('inert', next !== 'down');
    };
    const measure = () => {
      frame = 0;
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (dy !== 0) {
        const now = dy > 0 ? 'down' : 'up';
        if (now === dir) travel = 0;
        else {
          travel += Math.abs(dy);
          if (travel >= DIR_SLACK) { dir = now; travel = 0; }
        }
      }
      const past = -mark.getBoundingClientRect().top; // px the finder's top is above the screen
      if (past < BAR_FROM) set('rest');
      else set(dir === 'up' ? 'up' : 'down');
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  /* Step 2's four days and a review's "2 weeks ago" come from the visitor's clock,
     so only once hydrated (lib/useHydrated): the server's day is not the browser's. */
  const hydrated = useHydrated();
  // Mon 16 · Tue 17 (picked) · Wed 18 · Thu 19: the next four days in IST (lib/nextAvailable).
  const days = useMemo(() => (hydrated ? nextIstDays(4) : null), [hydrated]);
  const reviews = Array.isArray(initial?.reviews) ? initial.reviews : [];
  const bookHref = (c) => (c.slug ? `/book/${c.slug}` : `/therapist-profile?doctor=${encodeURIComponent(c.id)}`);
  const profileHref = (c) => (c.slug ? `/service-page/${c.pageSlug || c.slug}` : `/therapist-profile?doctor=${encodeURIComponent(c.id)}`);

  // This page hides the site header, so the menu and the Log In popup live here.
  const signedInClient = Boolean(isAuthenticated?.() && user?.role === 'client');
  const logIn = () => {
    if (signedInClient) router.push('/profile/sessions');
    else { authFromProfile.current = false; setAuthOpen(true); }
  };
  const bar = <Bar onMenu={() => setMenuOpen(true)} onLogIn={logIn} signedInClient={signedInClient} />;

  return (
    <div className={s.root}>
      <div className={s.page} data-k-skin="dec12" ref={skinRef}>

        {/* ───────────────── hero ───────────────── */}
        <header className={s.hero}>
          {bar}
          {/* The page's one h1 is today's line (kept for search engines), visually
              hidden; the drawn headline is not a heading. */}
          <h1 className={s.visuallyHidden}>കൂടെയുണ്ടാവും കൂട്ടായി</h1>
          <p className={s.headline}>
            Find your calm
            <br />
            with <span className={s.headlineBrand}>koott</span>
          </p>
          <ul className={s.heroStats}>
            {HERO_STATS.map((st) => (
              <li className={s.heroStat} key={st.label.join(' ')}>
                <svg className={s.heroStatIcon} viewBox="0 0 20 20" aria-hidden="true">{st.icon}</svg>
                <span className={s.heroStatText}>{st.label[0]}<br />{st.label[1]}</span>
              </li>
            ))}
          </ul>
        </header>

        {/* ───────────────── search and filters ───────────────── */}
        <div className={s.finder} ref={finderRef}>
          <div className={s.finderSearch}>
            <Search query={query} onQuery={setQuery} />
          </div>
          <FilterChipRow chips={chips} onOpen={openSheet} className={s.chipRow} />
        </div>

        {/* The fixed bar once the finder has gone (7858:80302 / 8036:30214). */}
        <div className={s.float} ref={floatRef} data-bar="rest" aria-hidden="true" inert>
          <div className={s.floatTop}>
            {bar}
            <div className={s.floatSearch}>
              <Search query={query} onQuery={setQuery} />
              <button
                type="button"
                className={clsx(s.floatFilter, filtered && s.isActive)}
                data-float-filter=""
                aria-haspopup="dialog"
                aria-label={filtered ? 'Filters (some applied)' : 'Filters'}
                onClick={() => openSheet(null)}
                inert
              >
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 6.7h10m0 0a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0Zm-5 6.6h10m-10 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" /></svg>
              </button>
            </div>
          </div>
          <div className={s.floatChips} data-float-chips="" inert>
            <FilterChipRow chips={chips} onOpen={openSheet} className={s.chipRow} />
          </div>
        </div>

        {/* ───────────────── therapists ───────────────── */}
        <section className={s.list} id="therapists" aria-label="Therapists">
          {status === 'loading' && <CardListSkeleton count={3} />}
          {status === 'error' && <p className={s.note}>We couldn’t load the therapists just now. Please refresh to try again.</p>}
          {status === 'ready' && visible.length === 0 && (
            <p className={s.note} data-home-empty="">
              {query.trim() ? `No therapist matches “${query.trim()}” here.` : 'No therapist matches these filters yet.'}
              {' '}
              <button type="button" className={s.noteLink} onClick={clearAll}>Show everyone</button>
            </p>
          )}
          {visible.map((c, i) => (
            <TherapistCard
              key={c.id}
              therapist={c}
              className={s.listCard}
              hint={i === 0}
              nextAt={order?.nextAt?.get(String(c.id)) || null}
              slotsOnDay={order?.slotsOnDay?.get(String(c.id)) ?? null}
              profileHref={profileHref(c)}
              bookHref={bookHref(c)}
            />
          ))}
          {status === 'ready' && visible.length > 0 && (
            <Link className={s.viewall} href="/book-malayali-psychologists">View all therapists</Link>
          )}
        </section>

        {/* Figma "Help": its own section, with a 16 gutter where the cards have 20. */}
        {status === 'ready' && visible.length > 0 && (
          <section className={s.helpwrap}>
            <a
              className={s.help}
              href={`https://wa.me/${CARE_WHATSAPP}?text=${encodeURIComponent('Hi Koott, I am not sure which therapist to choose.')}`}
              target="_blank"
              rel="noreferrer"
            >
              <span className={s.helpTile} aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path className={s.waDisc} d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z" />
                  <path className={s.waPhone} d="M8.6 7.3c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4l.8 1.9c.1.2.1.4 0 .6l-.6.8c-.1.2-.1.3 0 .5.6 1.1 1.5 2 2.6 2.6.2.1.4.1.5 0l.8-.9c.2-.2.4-.2.6-.1l1.8.9c.2.1.3.2.3.4 0 .5-.2 1.4-1 1.8-.7.4-1.7.5-3.6-.3-2.2-.9-3.7-3.2-3.8-3.4-.1-.2-1-1.3-1-2.5 0-1.1.6-1.7.8-2Z" />
                </svg>
              </span>
              <span className={s.helpText}>
                <span className={s.helpTitle}>Not sure who to choose?</span>
                <span className={s.helpBody}>Ask our care team on WhatsApp.</span>
              </span>
              <span className={s.helpBtn}>Chat</span>
            </a>
          </section>
        )}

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
                  </span>
                  <span className={s.pointText}>
                    <span className={s.pointTitle}>{t.title}</span>
                    <span className={s.pointBody}>{t.body}</span>
                  </span>
                </div>
              ))}
            </div>
            <div className={s.trustStats}>
              <div className={s.trustStat}>
                <span className={s.trustValue}>32k+</span>
                <span className={s.trustLabel}>sessions so far</span>
              </div>
              <div className={s.trustStat}>
                <span className={s.trustValue}>
                  <svg className={s.trustStar} viewBox="0 0 14 14" aria-hidden="true"><path d="M7.37659 1.0358C7.13839 0.922229 6.86164 0.922229 6.62344 1.0358C6.41751 1.13399 6.30397 1.30446 6.24672 1.39798C6.18752 1.49466 6.12676 1.61782 6.06754 1.73786L4.81003 4.28545L1.99716 4.69659C1.86475 4.71591 1.72889 4.73574 1.61869 4.76224C1.51208 4.78788 1.31496 4.84332 1.1581 5.0089C0.97663 5.20045 0.891287 5.46365 0.925832 5.72524C0.955694 5.95136 1.08277 6.11192 1.15405 6.19524C1.22774 6.28136 1.32612 6.37714 1.422 6.47049L3.45654 8.45214L2.97648 11.2511C2.95382 11.3831 2.93057 11.5185 2.92162 11.6315C2.91296 11.7409 2.90459 11.9455 3.0135 12.1461C3.13948 12.378 3.36341 12.5406 3.62291 12.5888C3.84727 12.6303 4.03935 12.5591 4.14064 12.5171C4.24537 12.4736 4.36695 12.4097 4.48546 12.3473L7.00001 11.0249L9.51458 12.3473C9.63308 12.4097 9.75466 12.4736 9.85939 12.5171C9.96068 12.5591 10.1528 12.6303 10.3771 12.5888C10.6366 12.5406 10.8606 12.378 10.9865 12.1461C11.0954 11.9455 11.0871 11.7409 11.0784 11.6315C11.0695 11.5185 11.0462 11.3831 11.0236 11.2512L10.5435 8.45214L12.5781 6.47047C12.6739 6.37713 12.7723 6.28135 12.846 6.19524C12.9173 6.11192 13.0443 5.95136 13.0742 5.72524C13.1087 5.46365 13.0234 5.20045 12.8419 5.0089C12.6851 4.84332 12.488 4.78788 12.3813 4.76224C12.2711 4.73574 12.1353 4.71591 12.0029 4.69658L9.19 4.28545L7.93251 1.73791C7.87328 1.61786 7.81251 1.49467 7.75331 1.39798C7.69606 1.30446 7.58252 1.13399 7.37659 1.0358Z" /></svg>
                  4.9 / 5
                </span>
                <span className={s.trustLabel}>Google rating</span>
              </div>
            </div>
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

        {/* ───────────────── how it works ───────────────── */}
        <section className={s.how} id="how">
          <div className={s.howHead}>
            <p className={s.eyebrow}>How it works</p>
            <h2 className={s.heading}>Start in about five minutes</h2>
          </div>
          <div className={s.steps}>
            {STEPS.map((step) => (
              <article className={s.step} key={step.n}>
                <div className={s.stepVisual}>
                  {step.visual === 'faces' && (
                    <div className={s.faces}>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <img key={i} className={clsx(s.face, s[`f${i}`])} src={`${ART}/face-${i}.webp`} alt="" width={67} height={67} loading="lazy" />
                      ))}
                      <img className={s.cursor} src={`${ART}/cursor.svg`} alt="" width={37} height={37} loading="lazy" />
                    </div>
                  )}
                  {step.visual === 'days' && (
                    <div className={s.days}>
                      {!days && [0, 1, 2, 3].map((i) => (
                        <div className={clsx(s.day, i === 1 && s.isOn)} key={i} aria-hidden="true">
                          <span className={s.dayN}>{' '}</span>
                          <span className={s.dayD}>{' '}</span>
                        </div>
                      ))}
                      {days?.map((d, i) => (
                        <div className={clsx(s.day, i === 1 && s.isOn)} key={d.day}>
                          <span className={s.dayN}>{d.day}</span>
                          <span className={s.dayD}>{d.date}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {step.visual === 'video' && (
                    <>
                      <img className={s.stepPhoto} src={`${ART}/step3-video.webp`} alt="" width={258} height={140} loading="lazy" />
                      <span className={s.stepPlay} aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path d="M8 5.1v13.8c0 .6.6 1 1.1.7l10.5-6.9c.5-.3.5-1.1 0-1.4L9.1 4.4c-.5-.3-1.1 0-1.1.7Z" /></svg>
                      </span>
                    </>
                  )}
                </div>
                <div className={s.stepText}>
                  <span className={s.stepNo}>{step.n}</span>
                  <h3 className={s.stepTitle}>{step.title}</h3>
                  <p className={s.stepBody}>{step.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ───────────────── is online therapy right for me? ───────────────── */}
        <section className={s.fit} aria-labelledby="home-fit-title">
          <div className={s.fitHead}>
            <h2 className={s.fitHeading} id="home-fit-title">Is online therapy right for me?</h2>
            <p className={s.fitSub}>For most everyday struggles, yes. Here’s an honest look at when it fits and when it doesn’t.</p>
          </div>
          <div className={s.fitCards}>
            {FIT_CARDS.map((card) => (
              <article className={clsx(s.fitCard, s[card.key])} key={card.key}>
                <div className={s.fitTop}>
                  <img className={s.fitArt} src={card.art} alt="" width={64} height={64} loading="lazy" style={{ width: 64, height: 64 }} />
                  <h3 className={s.fitTitle}>{card.title}</h3>
                </div>
                <ul className={s.fitList}>
                  {card.items.map((item) => (
                    <li className={s.fitItem} key={item}>
                      {card.key === 'good'
                        ? <span className={s.fitTick} aria-hidden="true">✓</span>
                        : <img className={s.fitDot} src={`${FIT}/fit-dot.svg`} alt="" width={24} height={24} style={{ width: 24, height: 24 }} aria-hidden="true" />}
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* ───────────────── FAQ ───────────────── */}
        <section className={s.faq}>
          <h2 className={s.heading}>Questions before you start</h2>
          <div className={s.faqList}>
            {FAQS.map((f, i) => (
              <div className={clsx(s.q, openFaq === i && s.isOpen)} key={f.q}>
                <button type="button" className={s.qRow} aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                  <span>{f.q}</span>
                  <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5" /></svg>
                </button>
                {openFaq === i && <p className={s.qA}>{f.a}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* ───────────────── next step: half over the footer ───────────────── */}
        <section className={s.ctaWrap}>
          <div className={s.cta}>
            <div className={s.ctaText}>
              <h2 className={s.ctaTitle}>Take the first step today</h2>
              <p className={s.ctaBody}>Talk to a licensed Malayali therapist and start feeling calmer.</p>
            </div>
            <Button kind="primary" size="lg" href="/book-malayali-psychologists" className={s.ctaBtn}>Book a session</Button>
          </div>
        </section>

        {/* Overlays portal into the scope, so they take its 12 Dec look (story 1.6). */}
        <UNSAFE_PortalProvider getContainer={() => skinRef.current}>
          <FilterSheet
            isOpen={sheet.open}
            onOpenChange={(open) => setSheet((v) => ({ ...v, open }))}
            panes={panes}
            applied={applied}
            openOn={sheet.on}
            onApply={applyFilters}
          />
        </UNSAFE_PortalProvider>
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
