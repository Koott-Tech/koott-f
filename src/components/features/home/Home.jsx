'use client';

/**
 * Home — Koott 2.0 (features/home since story 3.1; was components/home2/Home2).
 *
 * Built to the Figma file "Koott 2.0" (EzLwBjoYNqTa9RMEmOfyQO), section Home (WIP),
 * screen "Home mobile · DS2 test" (7858:79928). The phone design is 402 px wide and
 * every size, space, weight and colour below is taken from it; the laptop layout is the
 * same page widened (see Home.module.css). The therapist cards are the shared
 * TherapistCard (components/composites).
 *
 * Six blocks, top to bottom:
 *   hero          green gradient, menu / logo / Log in, search, landscape, privacy strip
 *   tabs          All Conditions · Clinical Psychology · Sexual Wellness · Psychiatry
 *   therapists    a card per therapist, newest free time first
 *   how it works  three steps
 *   FAQ           four questions
 *   CTA           "Take the first step today" (the site footer follows)
 *
 * What it asks the server for: the therapist list (/public/psychologists) and the card
 * order with each one's next free start and how many starts are left that day
 * (/public/psychologists/order). Search and the tabs filter that list in the browser.
 * A signed-in client is also asked about (/clients/follow-up): someone who has had a
 * session and has nothing booked gets the follow-up sheet (FollowUpSheet) over the page.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { scrollToY } from '@/lib/smoothScroll';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { publicApi } from '@/lib/api/public';
import { useApi } from '@/lib/api/useApi';
import { fetchTherapistOrder, applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { clientTimeZone } from '@/lib/sessionSlots';
import { useHydrated } from '@/lib/useHydrated';
import {
  dismissFollowUp, followUpToShow, isFollowUpDismissed, shouldAskFollowUp,
} from '@/lib/followUp';
import { therapistSlug } from '@/components/TherapistProfile';
import { profileSlug } from '@/lib/therapistSlug';
import { useAuth } from '@/contexts/AuthContext';
import AuthModal from '@/components/AuthModal';
import { AUTH_ERROR_KEY, pendingLoginAction } from '@/lib/clientJourney';
import { staffDestination } from '@/lib/staffRoles';
import clsx from 'clsx';
import { TherapistCard } from '@/components/composites/TherapistCard';
import { SiteMenu } from '@/components/site/SiteMenu';
import FollowUpSheet from './FollowUpSheet';
import { ctaNote, nextSlotToday } from './nextSlot';
import s from './Home.module.css';
import { CardListSkeleton } from '@/components/skeletons/Skeletons';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { CANCELLATION_RULE, REFUND_RULE } from '@/lib/policy';

const ART = '/design/home2';

/* The inline icons' strokes and fills: tokens (styles/tokens.css) and the kept
   values named in styles/reference-overrides.css, the same colours they had. */
const PAINT = {
  brand: 'var(--k-green-600)',
  ink: 'var(--k-neutral-900)',
  muted: 'var(--k-neutral-500)',
  white: 'var(--k-neutral-0)',
  moreIcon: 'var(--k-ref-more-icon)',
  stars: 'var(--k-ref-stars)', // EX-4 "Stars on Home": Keep
};

/* The category row sticks to the top. Once it has been stuck this far (px), the
   search bar joins it; below that it rests on its own, exactly where it was. */
const BAR_FROM = 64;
/* How far (px) the page has to move one way before the bar reacts, so a hand
   resting on a trackpad or a small bounce never flips it. */
const DIR_SLACK = 12;

/* The four tabs, and how each one picks therapists out of the list.
   role  → matched against the therapist's title ("Clinical Psychologist")
   need  → matched against what they help with (area_of_expertise) */
const TABS = [
  // `w` is the tab's width in Figma, so each label breaks onto the same two lines.
  { key: 'all', label: 'All Conditions', icon: '/design/home2/tab-all.svg', w: 91 },
  { key: 'clinical', label: 'Clinical Psychology', icon: '/design/home2/tab-clinical.svg', w: 94, kind: 'role', match: ['clinical'] },
  { key: 'sexual', label: 'Sexual Wellness', icon: '/design/home2/tab-sexual.svg', w: 78, kind: 'need', match: ['sex', 'intimacy', 'vaginismus', 'erectile', 'ejaculation', 'libido'] },
  { key: 'psychiatry', label: 'Psychiatry Department', icon: '/design/home2/tab-psychiatry.svg', w: 97, kind: 'role', match: ['psychiatr'] },
];

// The care team's WhatsApp, the same number the client dashboard uses.
const CARE_WHATSAPP = SUPPORT_WHATSAPP; // lib/contact

// Figma "Trust" (8029:23898). Icons are drawn here rather than imported so the
// section carries no extra request.
const TRUST_POINTS = [
  {
    title: 'Verified therapists',
    body: 'Qualified and checked by our clinical team.',
    icon: <path d="M10 2.2 3.8 4.6v4.8c0 3.4 2.4 6.1 6.2 8.4 3.8-2.3 6.2-5 6.2-8.4V4.6L10 2.2Zm-2.3 7.3 1.8 1.8 3.3-3.4" style={{ stroke: PAINT.brand }} strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  },
  {
    title: 'Only you and your therapist',
    body: 'What you share stays between you two.',
    icon: <path d="M6.3 8.6V6.4a3.7 3.7 0 1 1 7.4 0v2.2M5 8.6h10v8.1H5V8.6Z" style={{ stroke: PAINT.brand }} strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  },
  {
    title: 'In your language',
    body: 'Malayalam, English and more.',
    icon: <path d="M2.5 4.6h7.1M6 3v1.6m2 0c0 3.1-2.4 5.7-5.5 5.7m5.5-5.7c0 1.7-.9 3.3-2.3 4.4M7.3 9.1 5 6.9m5.4 8.2h6.1m-7.3 2.3 4.2-9.1 4.1 9.1" style={{ stroke: PAINT.brand }} strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
  },
];

const TRUST_STATS = [
  { value: '30,000+', label: 'sessions so far' },
  { value: '4.9 / 5', label: 'Google rating' },
];

// Marked "placeholder copy" in the Figma, so they are the design's words, not
// quotes from real clients. Swap them here once the real ones are chosen.
const REVIEWS = [
  { text: '“Saying it in Malayalam made all the difference. I felt understood from the first session.”', name: 'Anjali', place: 'Dubai' },
  { text: '“Booked at night and talked the same evening. Simple and private.”', name: 'Rahul', place: 'Kochi' },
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

/** Mon 16 · Tue 17 (picked) · Wed 18 · Thu 19 — the next four days, as step 2 draws them. */
function nextDays() {
  const out = [];
  for (let i = 0; i < 4; i += 1) {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    out.push({ day: d.toLocaleDateString('en-GB', { weekday: 'short' }), date: d.getDate() });
  }
  return out;
}

// Slugs ("bipolar-disorder") become "Bipolar Disorder"; labels already written out
// ("Anxiety and stress", from the imported profiles) are kept as they are.
const titleCase = (s) => (/[A-Z ]/.test(String(s || '')) ? String(s) : String(s || '')
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, (c) => c.toUpperCase())
  .replace(/\bAdhd\b/i, 'ADHD')
  .replace(/\bOcd\b/i, 'OCD'));

/** The four category tabs. */
function CategoryTabs({ tab, onPick }) {
  const ref = useRef(null);
  const [atEnd, setAtEnd] = useState(false);
  const onScroll = () => {
    const el = ref.current;
    if (el) setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
  };
  const more = () => {
    const el = ref.current;
    if (el) el.scrollBy({ left: atEnd ? -200 : 200, behavior: 'smooth' });
  };
  return (
    <nav className={s.tabs} aria-label="Kinds of therapy">
      <div className={s.tabsScroll} ref={ref} onScroll={onScroll}>
        {TABS.map((x) => (
          <button
            key={x.key}
            type="button"
            className={clsx(s.tab, tab === x.key && s.isOn)}
            style={{ width: x.w }}
            aria-pressed={tab === x.key}
            onClick={() => onPick(x.key)}
          >
            <img src={x.icon} alt="" width={32} height={32} />
            <span className={s.tabLabel}>{x.label}</span>
            <i className={s.tabBar} aria-hidden="true" />
          </button>
        ))}
      </div>
      <button type="button" className={s.tabsMore} onClick={more} aria-label="More kinds of therapy">
        <svg viewBox="0 0 16 16" aria-hidden="true" className={atEnd ? s.isBack : undefined}>
          <path d="m6 3 5 5-5 5" style={{ stroke: PAINT.moreIcon }} strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      </button>
    </nav>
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
  const [tab, setTab] = useState('all');
  const [query, setQuery] = useState('');
  const [openFaq, setOpenFaq] = useState(0);
  const [slide] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const tabsRowRef = useRef(null);
  const sentinelRef = useRef(null);
  const floatRef = useRef(null);
  // The sheet was opened by a pending "please log in" from /profile, so signing in goes there.
  const authFromProfile = useRef(false);
  const listRef = useRef(null);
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
    // After the sheet unmounts, so the page can scroll again. Stop with the category
    // row at the top of the screen, the list straight under it.
    requestAnimationFrame(() => {
      const mark = sentinelRef.current;
      if (!mark) return;
      scrollToY(mark.getBoundingClientRect().top + window.scrollY);
    });
  }, [closeFollowUp]);
  const tz = useMemo(clientTimeZone, []);

  /* The Figma draws three dots but ships one landscape, so the dots stay on the
     first slide rather than animating over an image that never changes. Once the
     other two artworks exist, give SLIDES their sources and turn the timer back on. */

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
    };
  }), [rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const picked = TABS.find((x) => x.key === tab);
    return cards.filter((c) => {
      if (picked?.kind === 'role' && !picked.match.some((m) => c.role.toLowerCase().includes(m))) return false;
      if (picked?.kind === 'need' && !picked.match.some((m) => c.rawTags.some((x) => x.includes(m)))) return false;
      if (!q) return true;
      // Search covers the name and what they help with ("anxiety", "sleep"…).
      return c.name.toLowerCase().includes(q)
        || c.role.toLowerCase().includes(q)
        || c.rawTags.some((x) => x.replace(/-/g, ' ').includes(q));
    });
  }, [cards, tab, query]);

  /* The categories follow the list the way the design draws it (7858:80302 →
     8036:30214). There is one category row, and it is sticky, so it never jumps or
     appears twice. Once it is stuck:
       scrolling down  the row slides away up and the search bar stays (64)
       scrolling up    the row slides back in under the search bar (64 + 138)
       near the top    the search bar leaves and the row rests where it was
     Everything moves by transform and opacity only, and the state is written
     straight onto the two elements (data-bar), so scrolling never re-renders the
     page or the 30-odd cards under it. One read per frame at most. */
  useEffect(() => {
    const row = tabsRowRef.current;
    const bar = floatRef.current;
    const mark = sentinelRef.current;
    if (!row || !bar || !mark) return undefined;
    let frame = 0;
    let state = '';
    let lastY = window.scrollY;
    let travel = 0; // px moved against the current direction
    let dir = 'down';
    const set = (next) => {
      if (next === state) return;
      state = next;
      row.dataset.bar = next;
      bar.dataset.bar = next;
      const barShown = next !== 'rest';
      bar.toggleAttribute('inert', !barShown);
      bar.setAttribute('aria-hidden', barShown ? 'false' : 'true');
      row.toggleAttribute('inert', next === 'down');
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
      const past = -mark.getBoundingClientRect().top; // px the row has been stuck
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

  /* Step 2's four days come from the visitor's clock, so only once hydrated
     (lib/useHydrated): the server's day is not the browser's (a UTC server, an ISR
     page built before midnight). Until then four blank days of the same size. */
  const hydrated = useHydrated();
  const days = useMemo(() => (hydrated ? nextDays() : null), [hydrated]);
  /* "· Next slot today" only when it is true (UX-04): the earliest start still ahead
     among the listed therapists is today in the visitor's zone. Read from the clock,
     so only once hydrated; the server HTML says "From ₹749 per session". */
  const slotToday = hydrated && nextSlotToday(order, rows.map((r) => r.id), { now: new Date(), tz });
  const bookHref = (c) => (c.slug ? `/book/${c.slug}` : `/therapist-profile?doctor=${encodeURIComponent(c.id)}`);
  const profileHref = (c) => (c.slug ? `/service-page/${c.pageSlug || c.slug}` : `/therapist-profile?doctor=${encodeURIComponent(c.id)}`);

  // This page hides the site header, so the menu and the Log In popup live here.
  const logIn = () => {
    if (isAuthenticated?.() && user?.role === 'client') router.push('/profile/sessions');
    else { authFromProfile.current = false; setAuthOpen(true); }
  };

  return (
    <div className={s.root}>

      {/* ───────────────── hero ───────────────── */}
      <header className={s.hero}>
        <div className={s.heroGlow} aria-hidden="true" />
        <div className={s.topbar}>
          <button type="button" className={s.burger} onClick={() => setMenuOpen(true)} aria-label="Menu">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h12M3 18h18" style={{ stroke: PAINT.white }} strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
          <Link href="/" className={s.logo} aria-label="Koott home">
            <img src="/design/home/logo-white.svg" alt="Koott" width={74} height={23} />
          </Link>
          {/* The Figma is phone-only, so the laptop header is built from the same menu
              links: on a wide screen they read better across the bar than behind a
              hamburger, which stays for phones and tablets. */}
          <nav className={s.nav} aria-label="Main">
            <a href="#therapists">Find a therapist</a>
            <a href="#how">How it works</a>
            <Link href="/blog">Blog</Link>
            <Link href="/about-us">About Koott</Link>
          </nav>
          <button type="button" className={s.login} onClick={logIn}>
            {isAuthenticated?.() && user?.role === 'client' ? 'My sessions' : 'Log in'}
          </button>
        </div>

        <div className={s.searchbar}>
          <label className={s.search}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" style={{ stroke: PAINT.white }} strokeWidth="2" fill="none" /><path d="m11 11 3 3" style={{ stroke: PAINT.white }} strokeWidth="2" strokeLinecap="round" /></svg>
            <input
              type="search"
              className="ph-no-capture"
              value={query}
              placeholder="Search for therapist, concerns"
              aria-label="Search for a therapist or a concern"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>

        <div className={s.stage}>
          <img className={s.stageImg} src={`${ART}/hero-landscape-2.webp`} alt="" width={402} height={270} />
          {/* The design's headline is drawn artwork, so it is wrapped in the page's
              one h1 and the alt carries the words. Without this the home page has
              no h1 at all. */}
          <h1 className={s.stageWord}>
            <img src={`${ART}/malayalam-wordmark.svg`} alt="കൂടെയുണ്ടാവും കൂട്ടായി" width={202} height={89} />
          </h1>
          <div className={s.dots} role="presentation">
            {[0, 1, 2].map((i) => <i key={i} className={i === slide ? s.isOn : undefined} />)}
          </div>
          <p className={s.strip}>Only you and your therapist. Always.</p>
        </div>
      </header>

      {/* ───────────────── categories (sticky) + the search that joins them ───────────────── */}
      <i className={s.tabsMark} ref={sentinelRef} aria-hidden="true" />
      <div className={s.tabsRow} ref={tabsRowRef} data-bar="rest">
        <CategoryTabs tab={tab} onPick={setTab} />
      </div>
      <div className={s.float} ref={floatRef} data-bar="rest" aria-hidden="true" inert>
        <div className={s.floatSearch}>
          <label className={clsx(s.search, s.isSlim)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" style={{ stroke: PAINT.muted }} strokeWidth="2" fill="none" /><path d="m11 11 3 3" style={{ stroke: PAINT.muted }} strokeWidth="2" strokeLinecap="round" /></svg>
            <input
              type="search"
              className="ph-no-capture"
              value={query}
              placeholder="Search for therapist, concerns"
              aria-label="Search for a therapist or a concern"
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
        </div>
      </div>

      {/* ───────────────── therapists ───────────────── */}
      <section className={s.list} id="therapists" aria-label="Therapists" ref={listRef}>
        {status === 'loading' && <CardListSkeleton count={3} />}
        {status === 'error' && <p className={s.note}>We couldn’t load the therapists just now. Please refresh to try again.</p>}
        {status === 'ready' && visible.length === 0 && (
          <p className={s.note}>
            {query ? `No therapist matches “${query.trim()}” here.` : 'No therapist in this group yet.'}
            {' '}
            <button type="button" className={s.noteLink} onClick={() => { setQuery(''); setTab('all'); }}>Show everyone</button>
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


      {/* Figma "Help" (8029:23975). Its own section, not part of the list, because
          the Figma gives it a 16 gutter where the cards have 20. */}
      {status === 'ready' && visible.length > 0 && (
        <section className={s.helpwrap}>
            <a
              className={s.help}
              href={`https://wa.me/${CARE_WHATSAPP}?text=${encodeURIComponent('Hi Koott, I am not sure which therapist to choose.')}`}
              target="_blank"
              rel="noreferrer"
            >
              <span className={s.helpTile} aria-hidden="true">
                <svg viewBox="0 0 22 22"><path d="M4 16.5 2.8 18.9c-.3.5.1 1.1.7 1.1H11a8 8 0 1 0-8-8c0 1.6.5 3.2 1.3 4.5Z" style={{ stroke: PAINT.brand }} strokeWidth="1.83" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
              </span>
              <span className={s.helpText}>
                <span className={s.helpTitle}>Not sure who to choose?</span>
                <span className={s.helpBody}>Ask our care team on WhatsApp.</span>
              </span>
              <span className={s.helpBtn}>Chat</span>
            </a>
        </section>
      )}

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
                        <span className={s.dayN}>{'\u00a0'}</span>
                        <span className={s.dayD}>{'\u00a0'}</span>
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
                      <svg viewBox="0 0 24 24"><path d="M8 5.1v13.8c0 .6.6 1 1.1.7l10.5-6.9c.5-.3.5-1.1 0-1.4L9.1 4.4c-.5-.3-1.1 0-1.1.7Z" style={{ fill: PAINT.ink }} /></svg>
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

      {/* ───────────────── why people trust Koott ─────────────────
          Figma "Trust" (8029:23898). The Figma stages it beside the screen rather
          than inside it, so it is placed here, after the steps and before the FAQ.
          Its numbers and the two reviews are the design's own copy; the reviews are
          marked "placeholder copy" there, so they are kept in one list to swap. */}
      <section className={s.trust}>
        <div className={s.trustPanel}>
          <h2 className={s.heading}>Why people trust Koott</h2>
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
            {TRUST_STATS.map((s2) => (
              <div className={s.trustStat} key={s2.label}>
                <span className={s.trustValue}>{s2.value}</span>
                <span className={s.trustLabel}>{s2.label}</span>
              </div>
            ))}
          </div>
          <div className={s.reviews}>
            {REVIEWS.map((r) => (
              <article className={s.review} key={r.name + r.place}>
                <span className={s.stars} aria-label="Five out of five">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <svg key={i} viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1l1.8 3.7 4.1.6-3 2.9.7 4.1L7 10.4 3.4 12.3l.7-4.1-3-2.9 4.1-.6L7 1Z" style={{ fill: PAINT.stars }} /></svg>
                  ))}
                </span>
                <p className={s.reviewText}>{r.text}</p>
                <span className={s.reviewBy}>
                  <span className={s.reviewName}>{r.name}</span>
                  <span className={s.reviewPlace}>· {r.place}</span>
                </span>
              </article>
            ))}
          </div>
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
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 8 5 5 5-5" style={{ stroke: PAINT.ink }} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
              </button>
              {openFaq === i && <p className={s.qA}>{f.a}</p>}
            </div>
          ))}
        </div>
      </section>

      {/* ───────────────── next step ───────────────── */}
      <section className={s.ctaWrap}>
        <div className={s.cta}>
          <div className={s.ctaText}>
            <h2 className={s.ctaTitle}>Take the first step today</h2>
            <p className={s.ctaBody}>Talk to a licensed Malayali therapist and start feeling calmer.</p>
          </div>
          <div className={s.ctaButtons}>
            <Link className={s.ctaBtn} href="/book-malayali-psychologists">Book a session</Link>
            <p className={s.ctaNote}>{ctaNote(slotToday)}</p>
          </div>
        </div>
      </section>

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
