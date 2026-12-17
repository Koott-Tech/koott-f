'use client';

/**
 * Online therapy v2 — the ad landing at /ad-malayalipsychologist (story 3.10).
 *
 * Built to the 12 Dec Figma "Online therapy · v2" (10312:9165, labelled
 * "Individual Page/ Ad Landing V2"), drawn at 402. The page's own root carries
 * data-k-skin="dec12", so the 12 Dec roles apply here only; the site menu and the
 * login sheet stay outside it, and the filter sheet is portalled into it.
 *
 * Blocks, top to bottom (the words are in ./content.js):
 *   hero          the bar (menu · logo · Log In), the page's one h1, "Find my
 *                 therapist", three ticks, the round sofa-call illustration
 *   trust         Home's cream panel: points, two numbers, curated reviews (3.13)
 *   therapists    "Therapists who get it", the shared FilterChipRow (Q4: a choice
 *                 opens the listing with it in the URL), three TherapistCards from
 *                 the list Home reads, "See all therapists"
 *   topics        "Therapy can help with": chips over a scroll-snap row of cards,
 *                 each opening its condition page; pager dots follow
 *   outcomes      "What people tell us", a 2×2 grid
 *   how it works  Home's three steps
 *   stories       "In their words", a scroll-snap row with pager dots (Q3)
 *   help          the WhatsApp nudge
 *   FAQ           "Questions, answered": three tabs, each an accordion
 *
 * Nothing moves by itself; a chip or tab moves the row at once when the visitor
 * has asked for less motion.
 *
 * Data (src/app/ad-malayalipsychologist/page.js): the list, the card order, the
 * Expertise vocabulary and the curated reviews, read on the server from the
 * public API (lib/homeTherapists), the same for every visitor.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import AuthModal from '@/components/AuthModal';
import { SiteMenu } from '@/components/site/SiteMenu';
import { useFrameSession } from '@/components/site/useFrameSession';
import { TherapistCard } from '@/components/composites/TherapistCard';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet } from '@/components/composites/FilterSheet';
import { therapistSlug } from '@/components/TherapistProfile';
import { applyTherapistOrder, orderFromList } from '@/lib/therapistOrder';
import { profileSlug } from '@/lib/therapistSlug';
import { useHydrated } from '@/lib/useHydrated';
import { relativeDate } from '@/lib/relativeDate';
import { nextIstDays } from '@/lib/nextAvailable';
import { whatsappUrl } from '@/lib/contact';
import { PRICE_BANDS } from '@/lib/filters/priceBands';
import { AVAILABILITY_OPTIONS, expertiseOptions, languageOptions } from '@/lib/filters/therapistFilters';
import { LISTING_PATH, listingHref } from '@/lib/filters/listingUrl';
import { track } from '@/analytics';
import {
  FAQ_TABS, FAQ_TITLE, HELP, HERO, HOW_TITLE, OUTCOMES, OUTCOMES_HEAD, STEPS, STORIES, STORIES_TITLE,
  THERAPISTS, TOPICS, TOPICS_HEAD, TRUST_POINTS, TRUST_STATS,
} from './content';
import s from './OnlineTherapy.module.css';
import { Logo } from '@/components/primitives/Logo';

const ART = '/design/home2';
const OWN = '/design/online-therapy';
/** Cards drawn on the page; "See all therapists" has the rest. */
const CARD_COUNT = 3;

/* The chips, in Home's order, and the sheet's rail labels. */
const CHIPS = [
  { id: 'expertise', label: 'Expertise', pane: 'Expertise' },
  { id: 'language', label: 'Language', pane: 'Languages' },
  { id: 'availability', label: 'Availability', pane: 'Availability' },
  { id: 'price', label: 'Price', pane: 'Price' },
];

const ICONS = {
  clinical: <path fillRule="evenodd" clipRule="evenodd" d="M9.76186 0.907025C9.91995 0.884182 10.0805 0.884182 10.2386 0.907025C10.4208 0.933352 10.5903 0.997397 10.7249 1.04825L10.761 1.06185L15.338 2.77811C15.8528 2.97032 16.305 3.13912 16.6531 3.44597C16.9577 3.71441 17.1924 4.05298 17.3368 4.43244C17.5018 4.8662 17.5011 5.34879 17.5003 5.89833L17.5002 9.99989C17.5002 12.3554 16.2191 14.3192 14.8343 15.7619C13.4403 17.2142 11.8452 18.24 11.0018 18.7321L10.9677 18.7521C10.8137 18.8425 10.614 18.9598 10.3497 19.0165C10.1335 19.0628 9.86697 19.0628 9.65075 19.0165C9.38649 18.9598 9.18671 18.8425 9.0328 18.7521L8.99864 18.7321C8.15522 18.24 6.56019 17.2142 5.1661 15.7619C3.7813 14.3192 2.50022 12.3554 2.50022 9.99989L2.50011 5.89833C2.49931 5.3488 2.49861 4.8662 2.66367 4.43244C2.80806 4.05298 3.0427 3.71441 3.34729 3.44597C3.69548 3.13912 4.1476 2.97032 4.66242 2.77811L9.23945 1.06185L9.27552 1.04825C9.41014 0.997398 9.57967 0.933352 9.76186 0.907025ZM13.5061 8.08926C13.8316 7.76382 13.8316 7.23618 13.5061 6.91074C13.1807 6.58531 12.6531 6.58531 12.3276 6.91074L9.16687 10.0715L8.08946 8.99408C7.76402 8.66864 7.23638 8.66864 6.91095 8.99408C6.58551 9.31952 6.58551 9.84715 6.91095 10.1726L8.57761 11.8393C8.90305 12.1647 9.43069 12.1647 9.75613 11.8393L13.5061 8.08926Z" />,
  private: <path fillRule="evenodd" clipRule="evenodd" d="M5 6.66667C5 3.90524 7.23858 1.66667 10 1.66667C12.7614 1.66667 15 3.90524 15 6.66667V7.62527C15.2355 7.67688 15.4615 7.75202 15.68 7.86331C16.3072 8.18289 16.8171 8.69283 17.1367 9.32003C17.3428 9.72448 17.4249 10.1551 17.4632 10.6235C17.5 11.0745 17.5 11.6281 17.5 12.2989V13.5344C17.5 14.2052 17.5 14.7589 17.4632 15.2099C17.4249 15.6783 17.3428 16.1089 17.1367 16.5133C16.8171 17.1405 16.3072 17.6504 15.68 17.97C15.2755 18.1761 14.8449 18.2582 14.3765 18.2965C13.9255 18.3334 13.3719 18.3333 12.7011 18.3333H7.29894C6.62812 18.3333 6.07448 18.3334 5.62348 18.2965C5.15506 18.2582 4.72448 18.1761 4.32003 17.97C3.69283 17.6504 3.18289 17.1405 2.86331 16.5133C2.65724 16.1089 2.5751 15.6783 2.53683 15.2099C2.49998 14.7589 2.49999 14.2052 2.5 13.5344V12.2989C2.49999 11.6281 2.49998 11.0745 2.53683 10.6235C2.5751 10.1551 2.65724 9.72448 2.86331 9.32003C3.18289 8.69283 3.69283 8.18289 4.32003 7.86331C4.53845 7.75202 4.76449 7.67688 5 7.62527V6.66667ZM13.3333 6.66667V7.50135H6.66667V6.66667C6.66667 4.82572 8.15905 3.33333 10 3.33333C11.8409 3.33333 13.3333 4.82572 13.3333 6.66667ZM10.8333 12.0833C10.8333 11.6231 10.4602 11.25 10 11.25C9.53976 11.25 9.16667 11.6231 9.16667 12.0833V13.75C9.16667 14.2102 9.53976 14.5833 10 14.5833C10.4602 14.5833 10.8333 14.2102 10.8333 13.75V12.0833Z" />,
  language: <><path d="M7.49998 2.5C7.49998 2.03976 7.12688 1.66667 6.66665 1.66667C6.20641 1.66667 5.83331 2.03976 5.83331 2.5V3.33333H1.66665C1.20641 3.33333 0.833314 3.70643 0.833314 4.16667C0.833314 4.6269 1.20641 5 1.66665 5H8.56593C8.17812 6.64558 7.52632 8.16394 6.6467 9.51082C5.90559 8.81513 5.27709 7.98704 4.93428 7.17567C4.75516 6.75172 4.26627 6.55325 3.84232 6.73237C3.41837 6.91149 3.2199 7.40038 3.39902 7.82433C3.86047 8.9165 4.68384 9.98413 5.64565 10.8546C4.46033 12.2554 2.9922 13.4107 1.29579 14.2537C0.883638 14.4586 0.715565 14.9587 0.920385 15.3709C1.12521 15.783 1.62536 15.9511 2.03751 15.7463C3.9676 14.7871 5.63241 13.4674 6.96963 11.8698C7.30862 12.0865 7.65192 12.2741 7.9918 12.4268C8.41162 12.6154 8.90484 12.428 9.09346 12.0082C9.28207 11.5884 9.09464 11.0951 8.67483 10.9065C8.44154 10.8017 8.20537 10.6753 7.97049 10.5308C9.06106 8.89132 9.84611 7.02473 10.2735 5H11.6666C12.1269 5 12.5 4.6269 12.5 4.16667C12.5 3.70643 12.1269 3.33333 11.6666 3.33333H9.59707C9.58721 3.33316 9.57737 3.33316 9.56756 3.33333H7.49998V2.5Z" /><path fillRule="evenodd" clipRule="evenodd" d="M14.2936 7.75672C13.9502 7.59089 13.5498 7.59089 13.2064 7.75672C12.9077 7.90097 12.7457 8.15232 12.6653 8.28758C12.581 8.42929 12.4945 8.61019 12.4096 8.78789L10.0166 13.7914C10.0112 13.8021 10.006 13.8129 10.0011 13.8238L8.41488 17.1404C8.21631 17.5556 8.39191 18.0532 8.80711 18.2517C9.22231 18.4503 9.71986 18.2747 9.91844 17.8595L11.286 15H16.2139L17.5815 17.8595C17.7801 18.2747 18.2777 18.4503 18.6929 18.2517C19.1081 18.0532 19.2837 17.5556 19.0851 17.1404L17.4989 13.8238C17.494 13.8129 17.4888 13.8021 17.4834 13.7914L15.0904 8.78789C15.0055 8.61022 14.919 8.42928 14.8347 8.28758C14.7542 8.15232 14.5923 7.90097 14.2936 7.75672ZM13.75 9.84807L15.4168 13.3333H12.0831L13.75 9.84807Z" /></>,
};
const STAR = <path d="M7.37659 1.0358C7.13839 0.922229 6.86164 0.922229 6.62344 1.0358C6.41751 1.13399 6.30397 1.30446 6.24672 1.39798C6.18752 1.49466 6.12676 1.61782 6.06754 1.73786L4.81003 4.28545L1.99716 4.69659C1.86475 4.71591 1.72889 4.73574 1.61869 4.76224C1.51208 4.78788 1.31496 4.84332 1.1581 5.0089C0.97663 5.20045 0.891287 5.46365 0.925832 5.72524C0.955694 5.95136 1.08277 6.11192 1.15405 6.19524C1.22774 6.28136 1.32612 6.37714 1.422 6.47049L3.45654 8.45214L2.97648 11.2511C2.95382 11.3831 2.93057 11.5185 2.92162 11.6315C2.91296 11.7409 2.90459 11.9455 3.0135 12.1461C3.13948 12.378 3.36341 12.5406 3.62291 12.5888C3.84727 12.6303 4.03935 12.5591 4.14064 12.5171C4.24537 12.4736 4.36695 12.4097 4.48546 12.3473L7.00001 11.0249L9.51458 12.3473C9.63308 12.4097 9.75466 12.4736 9.85939 12.5171C9.96068 12.5591 10.1528 12.6303 10.3771 12.5888C10.6366 12.5406 10.8606 12.378 10.9865 12.1461C11.0954 11.9455 11.0871 11.7409 11.0784 11.6315C11.0695 11.5185 11.0462 11.3831 11.0236 11.2512L10.5435 8.45214L12.5781 6.47047C12.6739 6.37713 12.7723 6.28135 12.846 6.19524C12.9173 6.11192 13.0443 5.95136 13.0742 5.72524C13.1087 5.46365 13.0234 5.20045 12.8419 5.0089C12.6851 4.84332 12.488 4.78788 12.3813 4.76224C12.2711 4.73574 12.1353 4.71591 12.0029 4.69658L9.19 4.28545L7.93251 1.73791C7.87328 1.61786 7.81251 1.49467 7.75331 1.39798C7.69606 1.30446 7.58252 1.13399 7.37659 1.0358Z" />; /* Figma star-01 (solid) */

// Slugs ("bipolar-disorder") become "Bipolar Disorder"; written-out labels stay (as Home).
const titleCase = (v) => (/[A-Z ]/.test(String(v || '')) ? String(v) : String(v || '')
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, (c) => c.toUpperCase())
  .replace(/\bAdhd\b/i, 'ADHD')
  .replace(/\bOcd\b/i, 'OCD'));

/** A public list row → the card's shape (as Home maps it). */
const toCard = (p) => {
  const tags = Array.isArray(p.area_of_expertise) ? p.area_of_expertise : [];
  return {
    id: p.id,
    slug: therapistSlug(p),
    pageSlug: profileSlug(p),
    name: p.name || `${p.first_name || ''} ${p.last_name || ''}`.trim(),
    role: p.designation || p.specialist_category || '',
    photo: p.cover_image_url || p.profile_picture_url || null,
    voice: p.voice_intro_url || null,
    years: Number(p.experience_years) || 0,
    price: Number(p.individual_session_price || p.price) || 0,
    languages: Array.isArray(p.languages) && p.languages.length ? p.languages : ['Malayalam', 'English'],
    tags: tags.map(titleCase),
    expertise: Array.isArray(p.expertise) ? p.expertise.map(String) : [],
  };
};

/** "Anxiety · 6 sessions" — whatever the review has. */
const reviewMeta = (r) => [
  r.concern || null,
  Number.isFinite(r.sessions) && r.sessions > 0 ? `${r.sessions} ${r.sessions === 1 ? 'session' : 'sessions'}` : null,
].filter(Boolean).join(' · ');

const reducedMotion = () => typeof window !== 'undefined'
  && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * A scroll-snap row: which card is in view (for the dots and chips), and a way to
 * bring card i into view. The row scrolls by touch, wheel and keyboard on its own.
 */
function useSnapRow(ref, count) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const row = ref.current;
    if (!row) return undefined;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const items = Array.from(row.children);
      if (!items.length) return;
      const left = row.getBoundingClientRect().left + parseFloat(getComputedStyle(row).paddingLeft || '0');
      let best = 0;
      let bestDist = Infinity;
      items.forEach((el, i) => {
        const d = Math.abs(el.getBoundingClientRect().left - left);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      // At the end of the row the last cards cannot reach the start: the last one wins.
      if (row.scrollLeft + row.clientWidth >= row.scrollWidth - 2 && row.scrollLeft > 0) best = items.length - 1;
      setIndex(best);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(measure); };
    row.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      row.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ref, count]);
  const go = useCallback((i) => {
    setIndex(i);
    const row = ref.current;
    const el = row?.children[i];
    if (!row || !el || typeof row.scrollTo !== 'function') return;
    const pad = parseFloat(getComputedStyle(row).paddingLeft || '0');
    row.scrollTo({ left: el.offsetLeft - row.offsetLeft - pad, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [ref]);
  return { index, go };
}

function Dots({ count, index }) {
  return (
    <div className={s.dots} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => <span key={i} className={clsx(s.dot, i === index && s.isOn)} />)}
    </div>
  );
}

function Check() {
  return <svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 6.2 2.3 2.3 4.7-5" /></svg>;
}

export default function OnlineTherapy({ initial = null }) {
  const router = useRouter();
  const session = useFrameSession();
  const hydrated = useHydrated();
  const skinRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [sheet, setSheet] = useState({ open: false, on: null });
  const [faqTab, setFaqTab] = useState(0);
  const [openFaq, setOpenFaq] = useState(0);
  const tabRefs = useRef([]);

  const logIn = () => {
    if (session.kind === 'client') router.push('/profile');
    else if (session.kind === 'staff') router.push(session.dashboard);
    else setLoginOpen(true);
  };

  const rawOrder = initial?.order;
  const rawList = initial?.list;
  const order = useMemo(() => orderFromList(rawOrder), [rawOrder]);
  const all = useMemo(() => (rawList ? applyTherapistOrder(rawList, order).map(toCard) : []), [rawList, order]);
  const cards = all.slice(0, CARD_COUNT);
  const faces = all.filter((c) => c.photo).slice(0, 3);
  const reviews = Array.isArray(initial?.reviews) ? initial.reviews : [];
  // The next four days in IST, after hydration only (the visitor's clock, not the server's).
  const days = useMemo(() => (hydrated ? nextIstDays(4) : null), [hydrated]);
  const bookHref = (c) => (c.slug ? `/book/${c.slug}` : `/therapist-profile?doctor=${encodeURIComponent(c.id)}`);
  const profileHref = (c) => (c.slug ? `/service-page/${c.pageSlug || c.slug}` : `/therapist-profile?doctor=${encodeURIComponent(c.id)}`);

  /* The filter sheet's panes, as Home builds them. Applying opens the listing with
     the choice in its URL (Q4); nothing is applied on this page. */
  const panes = useMemo(() => {
    const by = {
      expertise: expertiseOptions(initial?.expertise, all),
      language: languageOptions(all),
      availability: AVAILABILITY_OPTIONS,
      price: PRICE_BANDS.map(({ value, label }) => ({ value, label })),
    };
    return CHIPS.map((c) => ({ id: c.id, label: c.pane, options: by[c.id] }));
  }, [all, initial?.expertise]);
  const chips = CHIPS.map((c) => ({ id: c.id, label: c.label, count: 0 }));
  const applyFilters = (next, changed) => {
    changed.forEach((id) => track('filter_applied', { filter: id, value: (next[id] || []).join(',') }));
    router.push(listingHref(next));
  };

  const topicRow = useRef(null);
  const storyRow = useRef(null);
  const topics = useSnapRow(topicRow, TOPICS.length);
  const stories = useSnapRow(storyRow, STORIES.length);

  const faq = FAQ_TABS[faqTab];
  const pickTab = (i) => { setFaqTab(i); setOpenFaq(0); };
  const onTabKey = (e) => {
    const n = FAQ_TABS.length;
    const to = { ArrowRight: (faqTab + 1) % n, ArrowLeft: (faqTab - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pickTab(to);
    tabRefs.current[to]?.focus();
  };

  return (
    <div className={s.root}>
      <div className={s.page} data-k-skin="dec12" ref={skinRef}>

        {/* ───────────────── hero ───────────────── */}
        <header className={s.hero}>
          <div className={s.topbar}>
            <button type="button" className={s.burger} onClick={() => setMenuOpen(true)} aria-label="Menu">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5h18M3 15.5h18" /></svg>
            </button>
            <Link href="/" className={s.logo} aria-label="Koott home">
              <Logo size="bar" label="" />
            </Link>
            {/* Figma writes "Log In"; the name stays "Log in", as on Home. */}
            <button type="button" className={s.login} onClick={logIn} aria-label="Log in">Log In</button>
          </div>
          <div className={s.heroInner}>
            <div className={s.heroCopy}>
              <div className={s.heroText}>
                <h1 className={s.h1}>{HERO.title}</h1>
                <p className={s.heroBody}>{HERO.body}</p>
              </div>
              <div className={s.heroActions}>
                <Link href={LISTING_PATH} className={s.pill} data-find-therapist="">{HERO.cta}</Link>
                <ul className={s.ticks}>
                  {HERO.ticks.map((t, i) => (
                    <li className={s.tick} key={t}>
                      <span className={clsx(s.tickMark, i === 0 && s.isFirst)}><Check /></span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <div className={s.art}>
              <img src={`${OWN}/sofa-call.webp`} alt="" width={300} height={300} />
            </div>
          </div>
        </header>

        {/* ───────────────── why people trust Koott ───────────────── */}
        <section className={s.trust} aria-labelledby="ot-trust">
          <div className={s.trustPanel}>
            <div className={s.trustHead}>
              <h2 className={s.trustHeading} id="ot-trust">Why people trust Koott</h2>
              <Ornament />
            </div>
            <div className={s.trustPoints}>
              {TRUST_POINTS.map((t) => (
                <div className={s.point} key={t.key}>
                  <span className={s.pointTile} aria-hidden="true"><svg viewBox="0 0 20 20">{ICONS[t.key]}</svg></span>
                  <span className={s.pointText}>
                    <span className={s.pointTitle}>{t.title}</span>
                    <span className={s.pointBody}>{t.body}</span>
                  </span>
                </div>
              ))}
            </div>
            <div className={s.trustStats}>
              <div className={s.trustStat}>
                <span className={s.trustValue}>{TRUST_STATS.sessions}</span>
                <span className={s.trustLabel}>{TRUST_STATS.sessionsLabel}</span>
              </div>
              <div className={s.trustStat}>
                <span className={s.trustValue}>
                  <svg className={s.trustStar} viewBox="0 0 14 14" aria-hidden="true">{STAR}</svg>
                  {TRUST_STATS.rating}
                </span>
                <span className={s.trustLabel}>{TRUST_STATS.ratingLabel}</span>
              </div>
            </div>
            {reviews.length > 0 && (
              <>
                <Ornament flip />
                <div className={s.reviews} data-ot-reviews="" role="region" aria-label="Reviews" tabIndex={0}>
                  {reviews.map((r) => {
                    const when = hydrated ? relativeDate(r.reviewedOn) : null;
                    const meta = reviewMeta(r);
                    const n = Math.max(0, Math.min(5, Math.round(Number(r.rating) || 0)));
                    return (
                      <article className={s.review} key={r.id}>
                        <span className={s.reviewTop}>
                          {n > 0 && (
                            <span className={s.stars} role="img" aria-label={`${n} out of 5 stars`}>
                              {Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 14 14" aria-hidden="true">{STAR}</svg>)}
                            </span>
                          )}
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

        {/* ───────────────── therapists who get it ───────────────── */}
        <section className={s.therapists} id="therapists" aria-labelledby="ot-therapists">
          <div className={s.sectionHead}>
            <h2 className={s.title} id="ot-therapists">{THERAPISTS.title}</h2>
            <FilterChipRow chips={chips} onOpen={(on) => setSheet({ open: true, on })} className={s.chipRow} />
          </div>
          {cards.length > 0 ? (
            <div className={s.cards}>
              {cards.map((c) => (
                <TherapistCard
                  key={c.id}
                  therapist={c}
                  className={s.card}
                  nextAt={order?.nextAt?.get(String(c.id)) || null}
                  slotsOnDay={order?.slotsOnDay?.get(String(c.id)) ?? null}
                  profileHref={profileHref(c)}
                  bookHref={bookHref(c)}
                />
              ))}
            </div>
          ) : (
            <p className={s.note}>We couldn’t load the therapists just now. See everyone on the full list.</p>
          )}
          <Link href={LISTING_PATH} className={s.more}>
            {faces.length > 0 && (
              <span className={s.moreFaces} aria-hidden="true">
                {faces.map((c) => <img key={c.id} src={c.photo} alt="" width={28} height={28} style={{ width: 28, height: 28 }} />)}
              </span>
            )}
            <span>{THERAPISTS.more}</span>
            <svg className={s.moreChev} viewBox="0 0 18 18" aria-hidden="true"><path d="M6.75 4.5 11.25 9l-4.5 4.5" /></svg>
          </Link>
        </section>

        {/* ───────────────── therapy can help with ───────────────── */}
        <section className={s.topics} aria-labelledby="ot-topics">
          <div className={s.sectionHead}>
            <h2 className={s.title} id="ot-topics">{TOPICS_HEAD.title}</h2>
            <p className={s.sub}>{TOPICS_HEAD.body}</p>
          </div>
          <div className={s.topicChips} role="group" aria-label="Topics">
            {TOPICS.map((t, i) => (
              <button
                type="button"
                key={t.id}
                className={clsx(s.topicChip, topics.index === i && s.isOn)}
                aria-pressed={topics.index === i}
                aria-controls={`ot-topic-${t.id}`}
                onClick={() => topics.go(i)}
              >
                {t.chip}
              </button>
            ))}
          </div>
          <div className={s.topicRow} ref={topicRow} role="region" aria-label="Topic cards" tabIndex={0}>
            {TOPICS.map((t) => (
              <article className={s.topicCard} key={t.id} id={`ot-topic-${t.id}`} aria-label={t.chip}>
                <div className={s.topicArt}>
                  <img src={`${OWN}/breathe.webp`} alt="" width={354} height={260} loading="lazy" />
                </div>
                <div className={s.topicText}>
                  <h3 className={s.topicTitle}>{t.title}</h3>
                  <p className={s.topicBody}>{t.body}</p>
                  <Link href={t.href} className={s.pill}>{t.cta}</Link>
                </div>
              </article>
            ))}
          </div>
          <Dots count={TOPICS.length} index={topics.index} />
        </section>

        {/* ───────────────── what people tell us ───────────────── */}
        <section className={s.outcomes} aria-labelledby="ot-outcomes">
          <div className={s.sectionHead}>
            <h2 className={s.title} id="ot-outcomes">{OUTCOMES_HEAD.title}</h2>
            <p className={s.sub}>{OUTCOMES_HEAD.body}</p>
          </div>
          <div className={s.outcomeGrid}>
            {OUTCOMES.map((o) => (
              <div className={clsx(s.outcome, s[o.tone])} key={o.key}>
                <span className={s.outcomeValue}>{o.value}</span>
                <span className={s.outcomeLabel}>{o.label}</span>
              </div>
            ))}
          </div>
        </section>

        {/* ───────────────── how it works ───────────────── */}
        <section className={s.how} id="how" aria-labelledby="ot-how">
          <h2 className={s.howTitle} id="ot-how">{HOW_TITLE}</h2>
          <div className={s.steps} role="region" aria-label="Steps" tabIndex={0}>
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
                      {(days || [0, 1, 2, 3].map((i) => ({ day: ' ', date: ' ', key: String(i) }))).map((d, i) => (
                        <div className={clsx(s.day, i === 1 && s.isOn)} key={d.key} aria-hidden={days ? undefined : 'true'}>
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

        {/* ───────────────── in their words ───────────────── */}
        <section className={s.stories} aria-labelledby="ot-stories">
          <h2 className={clsx(s.title, s.storiesTitle)} id="ot-stories">{STORIES_TITLE}</h2>
          <div className={s.storyRow} ref={storyRow} role="region" aria-label="Stories" tabIndex={0}>
            {STORIES.map((st) => (
              <figure className={clsx(s.story, s[st.tone])} key={st.key}>
                <span className={s.storyMark} aria-hidden="true">“</span>
                <blockquote className={s.storyQuote}>{st.quote}</blockquote>
                <figcaption className={s.storyBy}>{st.by}</figcaption>
              </figure>
            ))}
          </div>
          <Dots count={STORIES.length} index={stories.index} />
        </section>

        {/* ───────────────── WhatsApp nudge ───────────────── */}
        <section className={s.helpwrap}>
          <a className={s.help} href={whatsappUrl(HELP.message)} target="_blank" rel="noreferrer">
            <span className={s.helpTile} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path className={s.waDisc} d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z" />
                <path className={s.waPhone} d="M8.6 7.3c.2-.4.4-.4.6-.4h.5c.2 0 .4 0 .6.4l.8 1.9c.1.2.1.4 0 .6l-.6.8c-.1.2-.1.3 0 .5.6 1.1 1.5 2 2.6 2.6.2.1.4.1.5 0l.8-.9c.2-.2.4-.2.6-.1l1.8.9c.2.1.3.2.3.4 0 .5-.2 1.4-1 1.8-.7.4-1.7.5-3.6-.3-2.2-.9-3.7-3.2-3.8-3.4-.1-.2-1-1.3-1-2.5 0-1.1.6-1.7.8-2Z" />
              </svg>
            </span>
            <span className={s.helpText}>
              <span className={s.helpTitle}>{HELP.title}</span>
              <span className={s.helpBody}>{HELP.body}</span>
            </span>
            <span className={s.helpBtn}>{HELP.cta}</span>
          </a>
        </section>

        {/* ───────────────── questions, answered ───────────────── */}
        <section className={s.faq} aria-labelledby="ot-faq">
          <h2 className={s.title} id="ot-faq">{FAQ_TITLE}</h2>
          <div className={s.faqTabs} role="tablist" aria-label="Question topics" onKeyDown={onTabKey}>
            {FAQ_TABS.map((t, i) => (
              <button
                type="button"
                role="tab"
                key={t.id}
                id={`ot-faq-tab-${t.id}`}
                ref={(el) => { tabRefs.current[i] = el; }}
                className={clsx(s.faqTab, faqTab === i && s.isOn)}
                aria-selected={faqTab === i}
                aria-controls="ot-faq-panel"
                tabIndex={faqTab === i ? 0 : -1}
                onClick={() => pickTab(i)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className={s.faqList} role="tabpanel" id="ot-faq-panel" aria-labelledby={`ot-faq-tab-${faq.id}`}>
            {faq.items.map((f, i) => {
              const open = openFaq === i;
              const id = `ot-faq-${faq.id}-${i}`;
              return (
                <div className={clsx(s.q, open && s.isOpen)} key={f.q}>
                  <h3 className={s.qHead}>
                    <button type="button" className={s.qRow} aria-expanded={open} aria-controls={id} onClick={() => setOpenFaq(open ? -1 : i)}>
                      <span className={s.qText}>{f.q}</span>
                      <span className={s.qSign} aria-hidden="true">{open ? '−' : '+'}</span>
                    </button>
                  </h3>
                  {open && <p className={s.qA} id={id}>{f.a}</p>}
                </div>
              );
            })}
          </div>
        </section>

        {/* The filter sheet portals into the scope, so it takes its 12 Dec look (story 1.6). */}
        <UNSAFE_PortalProvider getContainer={() => skinRef.current}>
          <FilterSheet
            isOpen={sheet.open}
            onOpenChange={(open) => setSheet((v) => ({ ...v, open }))}
            panes={panes}
            applied={{}}
            openOn={sheet.on}
            onApply={applyFilters}
          />
        </UNSAFE_PortalProvider>
      </div>

      {/* The site menu (story 2.1): its Log in opens this page's login sheet. */}
      <SiteMenu isOpen={menuOpen} onOpenChange={setMenuOpen} onLogIn={() => setLoginOpen(true)} />
      {loginOpen ? <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} /> : null}
    </div>
  );
}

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
