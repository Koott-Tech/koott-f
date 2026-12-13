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
  clinical: <path d="M10 2.2 3.8 4.6v4.8c0 3.4 2.4 6.1 6.2 8.4 3.8-2.3 6.2-5 6.2-8.4V4.6L10 2.2Zm-2.3 7.3 1.8 1.8 3.3-3.4" />,
  private: <path d="M6.3 8.6V6.4a3.7 3.7 0 1 1 7.4 0v2.2M5 8.6h10v8.1H5V8.6Z" />,
  language: <path d="M2.5 4.6h7.1M6 3v1.6m2 0c0 3.1-2.4 5.7-5.5 5.7m5.5-5.7c0 1.7-.9 3.3-2.3 4.4M7.3 9.1 5 6.9m5.4 8.2h6.1m-7.3 2.3 4.2-9.1 4.1 9.1" />,
};
const STAR = <path d="M7 1l1.8 3.7 4.1.6-3 2.9.7 4.1L7 10.4 3.4 12.3l.7-4.1-3-2.9 4.1-.6L7 1Z" />;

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
              <img src="/design/home/logo-dark.svg" alt="Koott" width={94} height={29} style={{ width: 94, height: 29 }} />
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

function Ornament({ flip = false }) {
  return (
    <svg className={clsx(s.ornament, flip && s.isFlipped)} viewBox="0 0 120 16" aria-hidden="true">
      <path d="M2 13.5h116" />
      <path d="M58 8.5c-3.2 0-5-1.8-5-4 0-1.6 1.2-2.8 2.7-2.8 1.3 0 2.3 1 2.3 2.3 0 1.1-.8 1.9-1.8 1.9M58 8.5c-6 0-9-3.5-15-3.5-5 0-8 2.6-13 4.2M62 8.5c3.2 0 5-1.8 5-4 0-1.6-1.2-2.8-2.7-2.8-1.3 0-2.3 1-2.3 2.3 0 1.1.8 1.9 1.8 1.9M62 8.5c6 0 9-3.5 15-3.5 5 0 8 2.6 13 4.2M41 9.6c-2.4.4-4.4 1.6-6.4 3.1M79 9.6c2.4.4 4.4 1.6 6.4 3.1" />
    </svg>
  );
}
