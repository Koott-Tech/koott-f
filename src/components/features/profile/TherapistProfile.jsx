'use client';

/**
 * Therapist profile — the 12 Dec full page (story 3.2, P6), Figma 7858:80652
 * (drawn at 402), hero 10280:28236 (18 Dec), and the viewers from
 * 7981:20859 / 8012:21196. It was profile2/TherapistProfile2 with its injected
 * PROFILE2_CSS; it now reads TherapistProfile.module.css and the tokens.
 *
 *   hero          back and share, the old koott logo in glass behind the photo (Figma 10707:21606,
 *                 which is also the "koott" watermark), the 150 px photo on its story
 *                 ring (always turning, D11.3), name and role; the REG. NO band (not
 *                 drawn without a number)
 *   tabs          Overview / About / Media: a tap scrolls to the section, and
 *                 the tab follows the section being read (Availability went in
 *                 the 18 Dec update, P3; the Book bar carries the next time)
 *   Overview      audio intro, Experience and Starts from, Speaks, the concern
 *                 lines, Can help you with (the record's therapy_kinds of Individual /
 *                 Couple / Sexual / Child, its concerns as chips), Approaches I use,
 *                 Qualifications (the college fields and the registration), How you can meet
 *   About         About {first}, See how {first} works, What clients say (Figma
 *                 10707:25690: the tags and a swipe row of review cards; real reviews
 *                 first, then koott-b's demo ones; hidden with none, D11.9),
 *                 You might be wondering
 *   Media         Articles / Videos / Podcasts (hidden with none)
 *   book bar      the next free time as the card's AvailabilityLine writes it, and
 *                 Book a session; either opens booking on the date step (P3)
 *
 * A block is drawn only when there is something to put in it. Until therapists
 * publish their own, stories and media come from data/demoProfileMedia
 * (NEXT_PUBLIC_DEMO_MEDIA). Every time and day is Asia/Kolkata.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { UNSAFE_PortalProvider } from 'react-aria';
import clsx from 'clsx';
import Image from 'next/image';

import { StoryViewer } from '@/components/composites/StoryViewer';
import { VOICE_PLACEHOLDER } from '@/components/composites/TherapistCard';
import { NotBookableNote } from '@/components/features/booking/states/NotBookable';
import { openBooking } from '@/components/features/booking/BookingGate';
import { NOT_TAKING, isBookable } from '@/lib/notBookable';
import { therapistSlug } from '@/lib/therapistSlug';
import { goBack } from '@/lib/clientJourney';
import { scrollToY } from '@/lib/smoothScroll';
import { IST, addDays, dayKey, fetchSlots, isPsychiatristRecord } from '@/lib/sessionSlots';
import { availabilityText } from '@/components/composites/AvailabilityLine';
import { DEMO_MEDIA_ON, demoMediaFor, orderedForDemo } from '@/data/demoProfileMedia';
import { publicApi } from '@/lib/api/public';
import { track } from '@/analytics';
import ConcernSheet from './ConcernSheet';
import IntroPlayer from './IntroPlayer';
import {
  agoText, asList, bookUrl, concernLabel, concernLines, councilOf, durationOf, faqs as faqsOf, firstNameOf, initials,
  kindSegments, meetModes, nameOf, packagesOf, photoOf, profileReviews, qualifications, reviewTags, startsFrom,
} from './profileData';
import { markSeen, storyId, useStoriesSeen } from './storiesSeen';
import { isStuckEntry, useStuck } from '@/lib/useStuck';
import { applyPinned } from './pinBar';
import { getOpening, openingPreview } from '@/lib/profileOpening';
import { RevealImg } from '@/components/primitives/RevealImg';
import { ownPicture } from '@/lib/youtube';
import styles from './TherapistProfile.module.css';

/* Today and the next two days in IST, where the Book bar looks for the next free
   time when the order has none. Never read during the server render or hydration
   (the server's day can differ from the visitor's moment): null there, then the
   days once hydrated. Kept while the day stays the same. */
let clockCache = null;
function readClock() {
  const today = dayKey(Date.now(), IST);
  if (!clockCache || clockCache.today !== today) {
    clockCache = { today, days: [today, addDays(today, 1), addDays(today, 2)] };
  }
  return clockCache;
}
const serverClock = () => null;
const noSubscribe = () => () => {};

const CONCERNS_SHOWN = 6;
const CHIPS_SHOWN = 5;
const APPROACHES_SHOWN = 3;
const MEDIA_KINDS = [['article', 'Articles'], ['video', 'Videos'], ['podcast', 'Podcasts']];

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.67, strokeLinecap: 'round', strokeLinejoin: 'round' };
const I = {
  back: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} /></svg>,
  share: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17.5 10v3.5c0 1.4 0 2.1-.27 2.64a2.5 2.5 0 0 1-1.1 1.09c-.53.27-1.23.27-2.63.27h-7c-1.4 0-2.1 0-2.64-.27a2.5 2.5 0 0 1-1.09-1.1C2.5 15.6 2.5 14.9 2.5 13.5V10M13.33 5.83 10 2.5m0 0L6.67 5.83M10 2.5v10" {...S} /></svg>,
  chevDown: <svg viewBox="0 0 20 20" aria-hidden="true" className="km-turn"><path d="m5 7.5 5 5 5-5" {...S} /></svg>,
  arrowRight: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.33 8h9.34m0 0L8 3.33M12.67 8 8 12.67" {...S} strokeWidth={1.33} /></svg>,
  play: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.3v11.4l9.2-5.7-9.2-5.7Z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5h2.6v11H6.5zM10.9 4.5h2.6v11h-2.6z" fill="currentColor" /></svg>,
  headphones: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5ZM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3v5Z" {...S} strokeWidth={2} /></svg>,
};

/* The review avatar: Home's blurred photo (Figma 7843:9669), shifted a little per card so no two match. */
const AVATAR_SHIFT = [[0, 0], [-4, 2], [3, -3], [-2, -4], [4, 3], [-3, 4]];

/** One "What clients say" card (Figma Profile/Review card 10707:25698). `ago` is '' until hydrated. */
function ReviewCard({ review, index, ago }) {
  const [dx, dy] = AVATAR_SHIFT[index % AVATAR_SHIFT.length];
  return (
    <li className={styles.review}>
      <span className={styles.reviewTop}>
        <span className={styles.reviewStars} role="img" aria-label={`${review.rating} out of 5 stars`}>
          {Array.from({ length: review.rating }, (_, i) => (
            <img key={i} src="/design/profile3/review-star.svg" alt="" style={{ width: 14, height: 14 }} />
          ))}
        </span>
        {ago && <span className={styles.reviewAgo}>{ago}</span>}
      </span>
      <p className={styles.reviewQuote}>{review.quote}</p>
      <span className={styles.reviewBy}>
        <span className={styles.reviewAvatar} aria-hidden="true">
          <Image src="/design/home6/review-photo.webp" alt="" width={44} height={44} loading="lazy"
            style={{ width: 44, height: 44, translate: `${dx}px ${dy}px` }} />
        </span>
        {review.name && <span className={styles.reviewName}>{review.name}</span>}
        {review.meta && <span className={styles.reviewMeta}>{review.meta}</span>}
      </span>
    </li>
  );
}

/** A section's heading row. */
const Head = ({ children, end }) => (
  <div className={styles.secHead}>
    <h2 className={styles.h2}>{children}</h2>
    {end}
  </div>
);

/* useLayoutEffect warns during the server render; it only has work in the browser. */
const useBrowserLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * `initialDetails` / `initialDemoIndex` (D11.10): what the server page already
 * read (the /details record, the place in the demo-media order). With them the
 * blocks and tabs are in the first paint, and the profile does not ask again.
 * `initialPackages`: the prices the server read, so "Starts from" is right in the
 * first paint; they are still asked for again, as a price can change.
 */
export default function TherapistProfile({ therapist, bookHref, initialDetails, initialDemoIndex, initialPackages, waysOn = false }) {
  const router = useRouter();
  const t = useMemo(() => therapist || {}, [therapist]);
  const rootRef = useRef(null);
  const [details, setDetails] = useState(initialDetails || null);
  const [next, setNext] = useState(() => { // { at }; opened from a card: the time the card showed
    const at = openingPreview(therapist?.id)?.nextAt;
    return at ? { at } : null;
  });
  const [demoIndex, setDemoIndex] = useState(Number.isInteger(initialDemoIndex) ? initialDemoIndex : -1);
  const haveDetails = Boolean(initialDetails);
  const haveDemoIndex = Number.isInteger(initialDemoIndex);
  const [packages, setPackages] = useState(initialPackages || []);
  const [slotMap, setSlotMap] = useState(null); // { istDay: [slot] } for the three days
  const [tab, setTab] = useState('overview');
  const [openFaq, setOpenFaq] = useState(0);
  const [bioOpen, setBioOpen] = useState(false);
  const [allConcerns, setAllConcerns] = useState(false);
  const [allChips, setAllChips] = useState(false);
  const [segment, setSegment] = useState(null);
  const [concernOpen, setConcernOpen] = useState(null);
  const closeConcern = useCallback(() => setConcernOpen(null), []);
  const [allApproaches, setAllApproaches] = useState(false);
  const [mediaKind, setMediaKind] = useState('article');
  const [shared, setShared] = useState(false);
  const [listening, setListening] = useState(null);
  const [viewer, setViewer] = useState(null); // { mode, start, items? }
  const secs = useRef({});
  const nameRef = useRef(null);
  // D7a (MO2 gap 7): data-stuck on the tabs once they are pinned (lib/useStuck),
  // so they slide up with the site header only while pinned.
  const tabsMark = useRef(null);
  useStuck(tabsMark);
  const audio = useRef(null);

  const d = useMemo(() => ({ ...t, ...(details || {}) }), [t, details]);
  const name = nameOf(d);
  const first = firstNameOf(d);
  const photo = photoOf(d);
  const slug = t.slug || therapistSlug(t);
  /* A therapist koott.in still shows but who is not taking bookings (koott-b
     `bookable: false`): no times, price or Book button. Missing means bookable. */
  const bookable = isBookable(t);
  const psychiatrist = isPsychiatristRecord(d);
  const kind = psychiatrist ? 'psychiatry_30' : 'individual';
  const clock = useSyncExternalStore(noSubscribe, readClock, serverClock);
  const days = useMemo(() => clock?.days || [], [clock]);

  /* The funnel's profile step (story 4.2, requirement 10): once per therapist shown,
     as the profile before 3.4 sent it (lib analytics; consent decides whether it leaves). */
  useEffect(() => { if (t.id) track('counsellor_profile_view', {}, { psychologistId: t.id }); }, [t.id]);

  useEffect(() => {
    if (!t?.id) return undefined;
    let live = true;
    (async () => {
      const [det, order, list, pk] = await Promise.all([
        haveDetails ? null : publicApi.therapists.details(t.id).catch(() => null),
        bookable ? publicApi.therapists.orderBody('default').catch(() => null) : null,
        DEMO_MEDIA_ON && !haveDemoIndex ? publicApi.therapists.listBody().catch(() => null) : null,
        bookable ? publicApi.therapists.packagesBody(t.id).catch(() => null) : null,
      ]);
      if (!live) return;
      if (!haveDetails) setDetails(det?.data?.psychologist || null);
      const row = (order?.data?.order || order?.order || []).find?.((x) => x.id === t.id || x.psychologist_id === t.id);
      if (row) setNext({ at: row.nextAvailableAt || row.next_available_at || null });
      if (!haveDemoIndex) {
        const ld = list?.data ?? list?.message ?? list;
        const rows = ld?.psychologists || (Array.isArray(ld) ? ld : []);
        setDemoIndex(orderedForDemo(rows).findIndex((x) => x.id === t.id));
      }
      if (pk) setPackages(packagesOf(pk));
    })();
    return () => { live = false; };
  }, [t?.id, bookable, haveDetails, haveDemoIndex]);

  /* D11.10: opened under the card's sheet (ProfileOpening), whose Book bar is
     already in place: this one takes its place without sliding again. Before the
     first paint, so it never starts. */
  const bookbarRef = useRef(null);
  useBrowserLayoutEffect(() => {
    if (getOpening() && bookbarRef.current) bookbarRef.current.dataset.settled = '';
  }, []);

  /* Free starts for today and the next two days, keyed by IST day: the Book bar's
     next time when the order has none. */
  useEffect(() => {
    if (!t?.id || !bookable || !days.length) return undefined;
    let live = true;
    fetchSlots(t.id, days[0], days[2], kind, IST)
      .then((map) => {
        if (!live) return;
        // Starts already past are left out once, here, not on every render.
        const now = Date.now();
        setSlotMap(Object.fromEntries(Object.entries(map).map(([k, list]) => [k, list.filter((s) => new Date(s.startsAt).getTime() > now)])));
      })
      .catch(() => { if (live) setSlotMap({}); });
    return () => { live = false; };
  }, [t?.id, kind, days, bookable]);

  /* ── what the record holds; anything empty hides its block ── */
  const segments = kindSegments(d, { psychiatrist });
  const shownSegment = segments.find((s) => s.key === segment) || segments[0] || null;
  const segItems = shownSegment?.items || [];
  const chips = allChips ? segItems : segItems.slice(0, CHIPS_SHOWN);
  const lines = concernLines(d);
  const shownLines = allConcerns ? lines : lines.slice(0, CONCERNS_SHOWN);
  const languages = asList(d.languages_json || d.languages);
  const years = Number(d.experience_years) || 0;
  const from = startsFrom({ packages, price: d.price, bookable });
  const modes = meetModes(d);
  const quals = qualifications(d);
  const faqList = faqsOf(d);
  const reviews = useMemo(() => profileReviews(d), [d]);
  const tags = reviewTags(reviews);
  const now = clock ? Date.parse(clock.today) : NaN; // IST today; no relative dates in the server HTML
  const bio = String(d.description || '').trim();
  const approaches = Array.isArray(d.approaches) ? d.approaches : [];
  const shownApproaches = allApproaches ? approaches : approaches.slice(0, APPROACHES_SHOWN);
  const reg = String(d.registration_number || d.reg_no || '').trim();
  const council = councilOf(reg);
  const voice = d.voice_intro_url || VOICE_PLACEHOLDER;

  /* Real media first; the demo set only fills what is empty. */
  const demo = useMemo(() => demoMediaFor({ slug, index: demoIndex, photo }), [slug, demoIndex, photo]);
  const realVideos = Array.isArray(d.profile_videos) ? d.profile_videos : [];
  const videos = realVideos.length ? realVideos : demo.clips;
  const realMedia = Array.isArray(d.profile_media) ? d.profile_media : [];
  const allMedia = realMedia.length ? realMedia : demo.media;
  const mediaCounts = allMedia.reduce((o, m) => ({ ...o, [m.type]: (o[m.type] || 0) + 1 }), {});
  const mediaKinds = MEDIA_KINDS.filter(([k]) => mediaCounts[k]);
  const hasMedia = mediaKinds.length > 0;
  const shownKind = mediaKinds.some(([k]) => k === mediaKind) ? mediaKind : mediaKinds[0]?.[0];
  const mediaShown = allMedia.filter((m) => m.type === shownKind);
  const intro = d.intro_video_url
    ? [{ title: `Meet ${first}`, url: d.intro_video_url, thumb: d.intro_video_thumb || photo }]
    : [];
  const clips = useMemo(() => [...intro, ...videos], [intro.length, d.intro_video_url, videos]); // eslint-disable-line react-hooks/exhaustive-deps
  const storyIds = useMemo(() => clips.map(storyId), [clips]);
  const seen = useStoriesSeen(slug, storyIds);
  const hasStories = clips.length > 0;

  /* The Book bar's next free time, written as the card's AvailabilityLine writes it
     ("Next available in ⚡ 16 min", "Next available · Today, 8:25 PM"). */
  const earliest = days.map((k) => slotMap?.[k] || []).flat()[0] || null;
  const href = bookHref || `/book/${therapistSlug(t)}`;
  const dateHref = bookUrl(href, { kind, step: 'date' });
  const nextAt = next?.at || earliest?.startsAt || null;
  const avail = availabilityText({ nextAt, hydrated: Boolean(clock) });
  const nextValue = nextAt ? avail.value : 'Pick a time';

  const tabs = [
    ['overview', 'Overview'],
    ['about', 'About'],
    hasMedia && ['media', 'Media'],
  ].filter(Boolean);
  const hasAbout = bio || videos.length > 0 || reviews.length > 0 || faqList.length > 0;
  const tabIndex = tabs.findIndex(([k]) => k === tab);

  /* ── sticky top: the name pill, and scroll-spy for the tabs ── */
  const px = (n) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
  const stickyEnd = useCallback(() => {
    const el = secs.current.tabs;
    if (!el) return 108;
    return (parseFloat(getComputedStyle(el).top) || 0) + el.getBoundingClientRect().height;
  }, []);

  useEffect(() => {
    const el = nameRef.current;
    const bar = secs.current.bar;
    if (!el || !bar || typeof IntersectionObserver === 'undefined') return undefined;
    const top = px(bar.getBoundingClientRect().height + (parseFloat(getComputedStyle(bar).top) || 0));
    // D7b (MO2 gap 12): written straight onto the bar and the pill (pinBar), so
    // scrolling past the name never re-renders the profile.
    const pill = secs.current.pill;
    const io = new IntersectionObserver(([e]) => {
      applyPinned(bar, pill, isStuckEntry(e, top));
    }, { rootMargin: `-${top}px 0px 0px 0px`, threshold: 0 });
    io.observe(el);
    return () => { io.disconnect(); applyPinned(bar, pill, false); };
  }, [name]);

  const tabKeys = tabs.map(([k]) => k).join();
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const keys = tabKeys.split(',');
    const inBand = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { const k = e.target.dataset.sec; if (e.isIntersecting) inBand.add(k); else inBand.delete(k); });
      // The lowest section reaching into the band wins, so a short last section still lights up.
      const at = [...keys].reverse().find((k) => inBand.has(k));
      if (at) setTab((was) => (was === at ? was : at));
    }, { rootMargin: `-${px(stickyEnd()) + 1}px 0px -60% 0px`, threshold: 0 });
    keys.forEach((k) => secs.current[k] && io.observe(secs.current[k]));
    return () => io.disconnect();
  }, [tabKeys, stickyEnd]);

  const goTo = useCallback((key) => {
    const el = secs.current[key];
    if (!el) return;
    setTab(key);
    scrollToY(el.getBoundingClientRect().top + window.scrollY - stickyEnd());
  }, [stickyEnd]);

  const share = useCallback(async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) await navigator.share({ title: name, url });
      else { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 1800); }
    } catch { /* the visitor closed the sheet */ }
  }, [name]);

  const listen = useCallback((url) => {
    const a = audio.current;
    if (!a) return;
    if (listening === url) { a.pause(); setListening(null); return; }
    a.src = url;
    a.play().then(() => setListening(url)).catch(() => setListening(null));
  }, [listening]);

  const openMedia = (m) => {
    if (m.type === 'podcast') { listen(m.url); return; }
    if (m.type === 'video') {
      const items = mediaShown.map((x) => ({ title: x.title, url: x.url, thumb: x.thumb, poster: x.poster }));
      setViewer({ mode: 'video', start: Math.max(0, mediaShown.indexOf(m)), items });
    }
  };

  /* Booking opens on the date step (P3): the Book bar, its time, the story viewer's Book. */
  const book = (to = dateHref) => openBooking(router, to);

  /* ── the photo on its ring: Figma's conic ring turns slowly for everyone (D11.3);
     only the gradient layer turns, never the photo; still under reduced motion. ── */
  const portrait = (
    <span className={styles.avatar} data-ring="turning">
      <span className={styles.ring} aria-hidden="true">
        <span className={clsx(styles.ringTurn, 'km-loop-ring')} />
      </span>
      <span className={styles.photo}>
        {photo
          ? <RevealImg src={photo} alt={hasStories ? '' : name} style={{ width: '100%', height: '100%' }} />
          : <span className={styles.initials}>{initials(name)}</span>}
      </span>
    </span>
  );

  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={styles.page} data-k-skin="dec12" data-therapist-profile="" ref={rootRef}>
        <div className={styles.wrap}>
          {/* ── back, the name pill once the name has scrolled away, share ── */}
          <div className={styles.bar} ref={(el) => { secs.current.bar = el; }}>
            <button type="button" className={styles.round} onClick={() => goBack(router, '/book-malayali-psychologists')} aria-label="Go back">{I.back}</button>
            <button type="button" className={styles.pill} onClick={() => scrollToY(0)} aria-hidden="true" tabIndex={-1}
              ref={(el) => { secs.current.pill = el; }}>
              {photo ? <img src={photo} alt="" style={{ width: 26, height: 26 }} /> : <span className={styles.pillInitials}>{initials(name)}</span>}
              <span>{name}</span>
            </button>
            <button type="button" className={styles.round} onClick={share} aria-label={shared ? 'Link copied' : 'Share this profile'}>{I.share}</button>
          </div>

          <header className={styles.hero}>
            <div className={styles.portrait}>
              {/* Figma 10707:21606 as Figma renders it (letter shapes, 10% fill, 12% edge,
                  glass and shadows): the old koott logo, its "o" behind the photo. */}
              <span className={styles.watermark} aria-hidden="true">
                <img src="/design/profile3/old-logo-watermark.webp" alt="" style={{ width: 402, height: 358 }} />
              </span>
              {hasStories ? (
                <button type="button" className={styles.avatarOpen} onClick={() => setViewer({ mode: 'story', start: 0 })}
                  aria-label={`Watch ${first}'s story`} data-stories={seen ? 'seen' : 'new'}>
                  {portrait}
                </button>
              ) : portrait}
            </div>
            <div className={styles.intro}>
              <h1 className={styles.name} ref={nameRef}>{name}</h1>
              {d.designation && <span className={styles.role}>{d.designation}</span>}
            </div>
            {reg && (
              <p className={styles.reg} data-reg-band="">
                <img src="/design/profile3/reg-verified.svg" alt="" style={{ width: 16, height: 16 }} />
                <span>Reg. No: {reg}</span>
              </p>
            )}
          </header>

          <div className={styles.sheet}>
            <i className={styles.stuckMark} ref={tabsMark} aria-hidden="true" />
            <nav className={styles.tabs} aria-label="Profile sections" ref={(el) => { secs.current.tabs = el; }}>
              {tabs.map(([key, label]) => (
                <button type="button" key={key} className={clsx(styles.tab, tab === key && styles.isOn)}
                  aria-current={tab === key ? 'true' : undefined} onClick={() => goTo(key)}>
                  <span>{label}</span>
                </button>
              ))}
              {/* D7b (MO2 gap 19): one indicator that slides under the current tab. */}
              <i className={styles.tabInd} aria-hidden="true" data-on={tabIndex >= 0 || undefined}
                style={{ '--k-i': Math.max(0, tabIndex), '--k-n': tabs.length }} />
            </nav>

            {/* ── Overview ── */}
            <div className={styles.overview} data-sec="overview" ref={(el) => { secs.current.overview = el; }}>
              <div className={styles.introBlock}>
                {/* Their own client, sent here to book again (story 2.4): koott-b's words, with the ways on. */}
                {waysOn && !bookable && <div className={styles.waysOn}><NotBookableNote name={name} /></div>}
                <IntroPlayer src={voice} first={first} />

                {(years > 0 || from > 0) && (
                  <div className={styles.stats}>
                    {years > 0 && <div className={styles.stat}><b>{years}+ yrs</b><span>Experience</span></div>}
                    {years > 0 && from > 0 && <span className={styles.statDiv} aria-hidden="true" />}
                    {from > 0 && <div className={styles.stat}><b>₹{from.toLocaleString('en-IN')}</b><span>Starts from</span></div>}
                  </div>
                )}

                {languages.length > 0 && (
                  <ul className={styles.langs} aria-label="Languages">
                    <li className={styles.speaks}>
                      <img src="/design/profile3/translate.svg" alt="" style={{ width: 18, height: 18 }} />Speaks
                    </li>
                    {languages.map((l) => <li className={styles.lang} key={l}>{l}</li>)}
                  </ul>
                )}
              </div>
            </div>

            {lines.length > 0 && (
              <section className={clsx(styles.block, styles.concerns)} data-concern-lines="">
                <span className={styles.mascot} aria-hidden="true">
                  <img src="/design/profile3/mascot.svg" alt="" style={{ width: 87, height: 87 }} />
                </span>
                <Head>Concerns I can help you with</Head>
                <div className={styles.concernCard}>
                  <ul className={styles.concernList}>
                    {shownLines.map((c) => <li key={`${c.condition}-${c.line}`}>{c.line}</li>)}
                  </ul>
                  {lines.length > CONCERNS_SHOWN && (
                    <button type="button" className={clsx(styles.moreRound, allConcerns && styles.isOpen)}
                      onClick={() => setAllConcerns((v) => !v)} aria-expanded={allConcerns}
                      aria-label={allConcerns ? 'Show fewer concerns' : 'Show all concerns'}>
                      <img src="/design/profile3/more-chevron.svg" alt="" style={{ width: 16, height: 16 }} />
                    </button>
                  )}
                </div>
              </section>
            )}

            {segments.length > 0 && (
              <section className={styles.block}>
                <Head>Can help you with</Head>
                {segments.length > 1 && (
                  <div className={styles.segmented} role="group" aria-label="Kind of session">
                    <span className={styles.segThumb} aria-hidden="true"
                      style={{ '--k-i': Math.max(0, segments.indexOf(shownSegment)), '--k-n': segments.length }} />
                    {segments.map((s) => (
                      <button type="button" key={s.key} className={clsx(styles.seg, shownSegment?.key === s.key && styles.isOn)}
                        aria-pressed={shownSegment?.key === s.key}
                        onClick={() => { setSegment(s.key); setAllChips(false); }}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className={clsx(styles.chips, 'km-swap')} key={shownSegment?.key || 'all'}>
                  {chips.map((c) => (
                    <button key={c} type="button" className={styles.chip} aria-haspopup="dialog" onClick={() => setConcernOpen(c)}>
                      {concernLabel(c)}
                      <img src="/design/profile3/chip-arrow.svg" alt="" style={{ width: 14, height: 14 }} />
                    </button>
                  ))}
                  {!allChips && segItems.length > CHIPS_SHOWN && (
                    <button type="button" className={clsx(styles.chip, styles.isMore)} onClick={() => setAllChips(true)}>
                      +{segItems.length - CHIPS_SHOWN} more
                    </button>
                  )}
                </div>
              </section>
            )}

            {approaches.length > 0 && (
              <section className={styles.block}>
                <Head>Approaches I use</Head>
                <ul className={styles.approaches}>
                  {shownApproaches.map((a) => (
                    <li key={a.title}>
                      <img src="/design/profile3/approach-star.svg" alt="" style={{ width: 20, height: 20 }} />
                      <span>{a.title}</span>
                    </li>
                  ))}
                </ul>
                {!allApproaches && approaches.length > APPROACHES_SHOWN && (
                  <button type="button" className={styles.link} onClick={() => setAllApproaches(true)}>View more</button>
                )}
              </section>
            )}

            {(quals.length > 0 || reg) && (
              <section className={styles.block} data-qualifications="">
                <Head>Qualifications</Head>
                <ul className={styles.rows}>
                  {quals.map((q) => (
                    <li className={styles.row} key={`${q.title}-${q.sub}`}>
                      <span className={styles.rowIcon}><img src="/design/profile3/qual-cap.svg" alt="" style={{ width: 20, height: 20 }} /></span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{q.title}</span>
                        <span className={styles.rowSub}>{q.sub}</span>
                      </span>
                    </li>
                  ))}
                  {reg && (
                    <li className={styles.row}>
                      <span className={styles.rowIcon}><img src="/design/profile3/qual-verified.svg" alt="" style={{ width: 20, height: 20 }} /></span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{council}</span>
                        <span className={styles.rowSub}>Reg. no {reg} · verified</span>
                      </span>
                    </li>
                  )}
                </ul>
              </section>
            )}

            {modes.length > 0 && (
              <section className={styles.block}>
                <Head>How you can meet</Head>
                <ul className={styles.modes}>
                  {modes.map((m) => (
                    <li className={styles.mode} key={m.key}>
                      <img src={m.icon} alt="" style={{ width: 16, height: 16 }} />{m.label}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* ── About ── */}
            <div className={styles.aboutSec} data-sec="about" ref={(el) => { secs.current.about = el; }}>
              {bio && (
                <section className={clsx(styles.block, styles.bioBlock)}>
                  <Head>About {first}</Head>
                  <div className={styles.bio}>
                    <p className={bioOpen ? undefined : styles.clamped}>{bio}</p>
                    {bio.length > 120 && (
                      <button type="button" className={styles.link} onClick={() => setBioOpen((v) => !v)}>{bioOpen ? 'Read less' : 'Read more'}</button>
                    )}
                  </div>
                </section>
              )}

              {videos.length > 0 && (
                <section className={clsx(styles.block, bio && styles.joined)}>
                  <Head>See how {first} works</Head>
                  <div className={styles.rail}>
                    {videos.map((v, i) => {
                      const time = durationOf(v);
                      return (
                        <button type="button" className={styles.tile} key={`${v.title}-${i}`}
                          onClick={() => setViewer({ mode: 'video', start: intro.length + i })}>
                          <span className={styles.tileThumb}>
                            <RevealImg src={ownPicture(v.thumb) || photo} alt="" style={{ width: '100%', height: '100%' }} />
                            <span className={styles.badge}>
                              <img src="/design/profile3/tile-play.svg" alt="" style={{ width: 10, height: 10 }} />
                              {time && <span>{time}</span>}
                            </span>
                          </span>
                          <span className={styles.tileTitle}>{v.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {reviews.length > 0 && (
                <section className={styles.block} data-reviews="">
                  <Head>What clients say</Head>
                  {tags.length > 0 && (
                    <ul className={styles.reviewTags} aria-label="What clients mention most">
                      {tags.map((t) => (
                        <li className={styles.reviewTag} key={t.label}>
                          {t.label}<span className={styles.reviewTagCount}>{t.count}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ul className={styles.reviewRail} aria-label="Reviews">
                    {reviews.map((r, i) => <ReviewCard key={r.id} review={r} index={i} ago={agoText(r.at, now)} />)}
                  </ul>
                </section>
              )}

              {faqList.length > 0 && (
                <section className={styles.block}>
                  <Head>You might be wondering</Head>
                  <div className={styles.faq}>
                    {faqList.map((f, i) => (
                      <div className={clsx(styles.faqRow, openFaq === i && styles.isOpen)} key={f.q}>
                        <h3 className={styles.faqH}>
                          <button type="button" className={styles.q} aria-expanded={openFaq === i}
                            onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                            <span>{f.q}</span>{I.chevDown}
                          </button>
                        </h3>
                        {/* D7b (MO2 gap 14): opens and closes on .km-collapse; the chevron turns on .km-turn. */}
                        {f.a && (
                          <div className="km-collapse" data-open={openFaq === i} aria-hidden={openFaq !== i} inert={openFaq !== i}>
                            <div><p className={styles.a}>{f.a}</p></div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {!hasAbout && <span className={styles.emptyAnchor} />}
            </div>

            {/* ── Media ── */}
            {hasMedia && (
              <section className={clsx(styles.block, styles.media)} data-sec="media" ref={(el) => { secs.current.media = el; }}>
                <Head>Media</Head>
                <div className={styles.segmented} role="group" aria-label="Media">
                  <span className={styles.segThumb} aria-hidden="true"
                    style={{ '--k-i': Math.max(0, mediaKinds.findIndex(([k]) => k === shownKind)), '--k-n': mediaKinds.length }} />
                  {mediaKinds.map(([k, label]) => (
                    <button type="button" key={k} className={clsx(styles.seg, shownKind === k && styles.isOn)}
                      aria-pressed={shownKind === k} onClick={() => setMediaKind(k)}>
                      {label} ({mediaCounts[k]})
                    </button>
                  ))}
                </div>
                {shownKind === 'article' ? (
                  <div className={clsx(styles.articles, 'km-swap')} key="article">
                    {mediaShown.map((m) => {
                      const body = (
                        <>
                          <span className={styles.mText}>
                            <span className={styles.mType}>Article</span>
                            <span className={styles.mTitle}>{m.title}</span>
                            {m.meta && <span className={styles.mMeta}>{m.meta}</span>}
                          </span>
                          {m.thumb && <RevealImg className={styles.mThumb} src={ownPicture(m.thumb)} alt="" style={{ width: 64, height: 64 }} />}
                        </>
                      );
                      return m.url
                        ? <a className={styles.mCard} key={m.title} href={m.url}>{body}</a>
                        : <div className={styles.mCard} key={m.title}>{body}</div>;
                    })}
                  </div>
                ) : (
                  <div className={clsx(styles.grid, 'km-swap')} key={shownKind}>
                    {mediaShown.map((m) => {
                      const playing = m.type === 'podcast' && listening === m.url;
                      const time = durationOf(m);
                      return (
                        <button type="button" className={styles.gTile} key={m.title} onClick={() => openMedia(m)}
                          aria-label={m.type === 'podcast' ? `${playing ? 'Pause' : 'Play'} ${m.title}` : `Watch ${m.title}`}>
                          <span className={styles.gThumb}>
                            {m.thumb && <RevealImg src={ownPicture(m.thumb)} alt="" style={{ width: '100%', height: '100%' }} />}
                            <span className={styles.gPlay} aria-hidden="true">
                              {m.type === 'podcast' ? (playing ? I.pause : I.headphones) : I.play}
                            </span>
                            {time && (
                              <span className={styles.badge}>
                                <img src="/design/profile3/tile-play.svg" alt="" style={{ width: 10, height: 10 }} />
                                <span>{time}</span>
                              </span>
                            )}
                          </span>
                          <span className={styles.gTitle}>{m.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <audio ref={audio} preload="none" onEnded={() => setListening(null)} hidden />
              </section>
            )}

            <div className={styles.spacer} />
          </div>

          {/* ── the bar at the bottom (a card beside the page from 1024). An old
               #availability link lands here. ── */}
          <div className={styles.bookbar} id="availability" data-k-kb-bar="">
            <div className={styles.bookbarIn} ref={bookbarRef}>
              {bookable ? (
                <>
                  <button type="button" className={styles.next} onClick={() => book()} data-next-free="">
                    {/* D7b (MO2 gap 13): the time crosses over (.km-swap) when it changes, e.g. "Pick a time" → "Today, 8:25 PM". */}
                    <span className={clsx(styles.nextCap, 'km-swap')} key={`cap:${avail.label}`}>{avail.label}</span>
                    <span className={clsx(styles.nextSlot, 'km-swap')} key={`slot:${nextValue}`}>
                      {nextValue}
                      {avail.bolt && <img src="/design/profile3/flash.svg" alt="" style={{ width: 14, height: 14 }} />}
                    </span>
                  </button>
                  <button type="button" className={clsx(styles.book, 'km-press')} onClick={() => book()}>
                    <span className={clsx(styles.sheen, 'km-loop-sheen')} aria-hidden="true" />
                    <span className={styles.bookLabel}>Book a session</span>
                  </button>
                </>
              ) : (
                <div className={styles.next}><span className={styles.nextSlot}>{NOT_TAKING}</span></div>
              )}
            </div>
          </div>
        </div>

        {viewer && (
          <StoryViewer
            items={viewer.items || clips}
            start={viewer.start}
            mode={viewer.mode}
            name={name}
            photo={photo}
            verified={!!reg}
            onClose={() => setViewer(null)}
            onSeen={(i) => markSeen(slug, storyIds[i])}
            onBook={bookable ? () => { setViewer(null); book(); } : undefined}
          />
        )}

        <ConcernSheet raw={concernOpen} label={concernOpen ? concernLabel(concernOpen) : ''} onClose={closeConcern} />
      </div>
    </UNSAFE_PortalProvider>
  );
}
