'use client';

/**
 * Therapist profile: the 31 Dec full page, Figma 10905:9821 (drawn at 402) and its states
 * (10905:8348 to 10905:9791), with the viewer from 10945:12194 / 8012:21196.
 *
 *   hero          plain white: back and share, the 150 px photo on its story ring (one
 *                 slow turn in 8 s while a story is unseen, then grey), name and role
 *   tabs          Overview / About / Media: a tap scrolls to the section, and the tab
 *                 follows the section being read; they stay in reach under the top bar,
 *                 which takes the photo and name once the name has scrolled away
 *   Overview      the client's own pack ("2 sessions left with Irene"), or "Fully booked
 *                 right now"; the voice intro, Experience and Starts from, Speaks; What I
 *                 can help with (the concern lines), Areas of work (the record's
 *                 therapy_kinds, its concerns as chips), How you can meet, Training (the
 *                 college fields and the registration)
 *   About         About {first}, See how {first} works, You might be wondering
 *   Media         From {first}: Articles / Videos / Podcasts (hidden with none)
 *   book bar      always in view: the next free time and "Book now", which opens booking
 *                 on its first step; "Book session 2" with a pack; "Tell me when … is
 *                 free" (WhatsApp to the care team) when fully booked
 *
 * A block is drawn only when there is something to put in it. Until therapists
 * publish their own, stories and media come from data/demoProfileMedia
 * (NEXT_PUBLIC_DEMO_MEDIA). Every time and day is Asia/Kolkata. The server HTML is the
 * same for everyone: the pack is asked for in the signed-in client's browser only.
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { UNSAFE_PortalProvider } from 'react-aria';
import clsx from 'clsx';

import { StoryViewer } from '@/components/composites/StoryViewer';
import { VOICE_PLACEHOLDER } from '@/components/composites/TherapistCard';
import { NotBookableNote } from '@/components/features/booking/states/NotBookable';
import { openBooking } from '@/components/features/booking/BookingGate';
import { NOT_TAKING, isBookable } from '@/lib/notBookable';
import { therapistSlug } from '@/lib/therapistSlug';
import { goBack } from '@/lib/clientJourney';
import { scrollToY } from '@/lib/smoothScroll';
import { IST, addDays, dayKey, fetchSlots, isPsychiatristRecord } from '@/lib/sessionSlots';
import { whenLabel } from '@/lib/nextAvailable';
import { whatsappUrl } from '@/lib/contact';
import { useApi } from '@/lib/api/useApi';
import { clientReads } from '@/lib/api/client';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { DEMO_MEDIA_ON, demoMediaFor, orderedForDemo } from '@/data/demoProfileMedia';
import { publicApi } from '@/lib/api/public';
import { track } from '@/analytics';
import ConcernSheet from './ConcernSheet';
import IntroPlayer from './IntroPlayer';
import {
  asList, concernLabel, concernLines, councilOf, durationOf, faqs as faqsOf, firstNameOf, initials,
  kindSegments, meetModes, metaLine, nameOf, packagesOf, photoOf, qualifications, startsFrom,
} from './profileData';
import { isFullyBooked, packWith, tellMeText } from './clientPack';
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

const CONCERNS_SHOWN = 5;
const CHIPS_SHOWN = 5;
const DOTS_MOST = 8; // a longer pack says its count in words only
const MEDIA_KINDS = [['article', 'Articles'], ['video', 'Videos'], ['podcast', 'Podcasts']];

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const I = {
  back: <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M11.25 13.5 6.75 9l4.5-4.5" {...S} /></svg>,
  share: <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M15.75 9v3.15c0 1.26 0 1.89-.245 2.371a2.25 2.25 0 0 1-.984.984c-.48.245-1.11.245-2.371.245h-6.3c-1.26 0-1.89 0-2.371-.245a2.25 2.25 0 0 1-.984-.984C2.25 14.041 2.25 13.41 2.25 12.15V9M6 5.25l3-3 3 3M9 2.25v9" {...S} /></svg>,
  plus: <svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.75 9h10.5" {...S} /><path d="M9 3.75v10.5" {...S} /></svg>,
  play: <svg viewBox="3 2.9 14.2 14.2" aria-hidden="true"><path d="M6.5 4.3v11.4l9.2-5.7-9.2-5.7Z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5h2.6v11H6.5zM10.9 4.5h2.6v11h-2.6z" fill="currentColor" /></svg>,
  headphones: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5ZM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3v5Z" {...S} /></svg>,
};

/** A section's heading. */
const Head = ({ children }) => <h2 className={styles.h2}>{children}</h2>;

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
  const [next, setNext] = useState(() => { // { at, read }; opened from a card: the time the card showed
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
      if (row) setNext({ at: row.nextAvailableAt || row.next_available_at || null, read: true });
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
     next time when the order has none, and the second word on "fully booked". */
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
      .catch(() => {}); // not read: slotMap stays null, which is never "fully booked"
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
  const bio = String(d.description || '').trim();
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

  /* What the Book bar offers. The client's own pack comes first (their next session, with
     nothing to pay), then the next free time; with none for weeks, a word when there is one. */
  const auth = useOptionalAuth();
  const isClient = Boolean(auth && !auth.isLoading && auth.isAuthenticated?.() && auth.user?.role === 'client');
  const ownRead = useApi(isClient && bookable ? clientReads.packages : null);
  const pack = isClient && bookable ? packWith(ownRead.data?.data?.clientPackages, t.id) : null;
  const earliest = days.map((k) => slotMap?.[k] || []).flat()[0] || null;
  const href = bookHref || `/book/${therapistSlug(t)}`;
  const goHref = pack ? `${href}?package=${encodeURIComponent(pack.id)}` : href;
  const nextAt = next?.at || earliest?.startsAt || null;
  const fullyBooked = bookable && isFullyBooked({ orderRead: Boolean(next?.read), nextAt, slotMap });
  const nextValue = !nextAt ? 'Pick a time' : clock ? whenLabel(nextAt) : '\u00A0'; // a set time waits for the visitor's clock

  const tabs = [
    ['overview', 'Overview'],
    ['about', 'About'],
    hasMedia && ['media', 'Media'],
  ].filter(Boolean);
  const hasAbout = bio || videos.length > 0 || faqList.length > 0;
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

  /* Booking opens on its first step: the Book bar, its time, the story viewer's Book. */
  const book = () => openBooking(router, goHref);

  /* ── the photo on its ring: Figma's conic ring turns slowly while a story is unseen; once
     all are watched, or with none, it is grey and still. Only the gradient layer turns,
     never the photo; still under reduced motion. ── */
  const portrait = (
    <span className={styles.avatar} data-ring={hasStories && !seen ? 'turning' : 'still'}>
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
              {photo ? <img src={photo} alt="" style={{ width: 28, height: 28 }} /> : <span className={styles.pillInitials}>{initials(name)}</span>}
              <span>{name}</span>
            </button>
            <button type="button" className={styles.round} onClick={share} aria-label={shared ? 'Link copied' : 'Share this profile'}>{I.share}</button>
          </div>

          <header className={styles.hero}>
            <span className={styles.backdrop} aria-hidden="true">
              <img src="/design/profile5/wordmark.webp" alt="" style={{ width: 402, height: 222.333 }} />
            </span>
            <div className={styles.portrait}>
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
                {pack && (
                  <div className={clsx(styles.note, styles.pack, 'km-swap')} data-own-pack="">
                    <span className={styles.noteText}>
                      <span className={styles.noteTitle}>{pack.left} session{pack.left === 1 ? '' : 's'} left with {first}</span>
                      {pack.useBy && <span className={styles.noteSub}>Use by {pack.useBy}</span>}
                    </span>
                    {pack.total <= DOTS_MOST && (
                      <span className={styles.dots} aria-hidden="true">
                        {Array.from({ length: pack.total }, (_, i) => <i key={i} data-used={i < pack.total - pack.left || undefined} />)}
                      </span>
                    )}
                  </div>
                )}
                {fullyBooked && (
                  <div className={clsx(styles.note, styles.full, 'km-swap')} data-fully-booked="">
                    <img src="/design/koott/glass-fully-booked-small.svg" alt="" style={{ width: 41.766, height: 42.679 }} />
                    <span className={styles.noteText}>
                      <span className={styles.noteTitle}>Fully booked right now</span>
                      <span className={styles.noteSub}>We’ll WhatsApp you when a time opens</span>
                    </span>
                  </div>
                )}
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
                      <img src="/design/profile5/translate.svg" alt="" style={{ width: 18, height: 18 }} />Speaks
                    </li>
                    {languages.map((l) => <li className={styles.lang} key={l}>{l}</li>)}
                  </ul>
                )}
              </div>
            </div>

            {lines.length > 0 && (
              <section className={styles.block} data-concern-lines="">
                <span className={styles.mascot} aria-hidden="true">
                  <img src="/design/profile3/mascot.svg" alt="" style={{ width: 79.7, height: 79.7 }} />
                </span>
                <Head>What I can help with</Head>
                <div className={clsx(styles.concernCard, lines.length > CONCERNS_SHOWN && styles.hasMore)}>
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
                <Head>Areas of work</Head>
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

            {modes.length > 0 && (
              <section className={styles.block}>
                <Head>How you can meet</Head>
                <ul className={styles.modes}>
                  {modes.map((m) => (
                    <li className={styles.mode} key={m.key}>
                      <img src={m.icon} alt="" style={{ width: 17, height: 17 }} />{m.label}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {(quals.length > 0 || reg) && (
              <section className={styles.block} data-qualifications="">
                <Head>Training</Head>
                <ul className={styles.rows}>
                  {quals.map((q) => (
                    <li className={styles.row} key={`${q.title}-${q.sub}`}>
                      <span className={styles.rowIcon}><img src="/design/profile4/training-cap.svg" alt="" style={{ width: 19, height: 19 }} /></span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{q.title}</span>
                        <span className={styles.rowSub}>{q.sub}</span>
                      </span>
                    </li>
                  ))}
                  {reg && (
                    <li className={styles.row}>
                      <span className={styles.rowIcon}><img src="/design/profile4/training-shield.svg" alt="" style={{ width: 19, height: 19 }} /></span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{council}</span>
                        <span className={styles.rowSub}>Reg. no {reg}, verified</span>
                      </span>
                    </li>
                  )}
                </ul>
              </section>
            )}

            {/* ── About ── */}
            <div className={styles.aboutSec} data-sec="about" ref={(el) => { secs.current.about = el; }}>
              {bio && (
                <section className={styles.block}>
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
                      const thumb = ownPicture(v.thumb) || photo;
                      return (
                        <button type="button" className={styles.tile} key={`${v.title}-${i}`}
                          onClick={() => setViewer({ mode: 'video', start: intro.length + i })}>
                          <span className={clsx(styles.tileThumb, thumb === photo && styles.isPhoto)}>
                            {thumb && <RevealImg src={thumb} alt="" style={{ width: '100%', height: '100%' }} />}
                            <span className={styles.tilePlay}>
                              <img src="/design/profile4/tile-play.svg" alt="" style={{ width: 16, height: 16 }} />
                            </span>
                          </span>
                          <span className={styles.tileTitle}>{v.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {faqList.length > 0 && (
                <section className={clsx(styles.block, styles.wondering)}>
                  <Head>You might be wondering</Head>
                  <div className={styles.faq}>
                    {faqList.map((f, i) => (
                      <div className={styles.faqRow} key={f.q}>
                        <h3 className={styles.faqH}>
                          <button type="button" className={styles.q} aria-expanded={openFaq === i}
                            onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                            <span>{f.q}</span>{I.plus}
                          </button>
                        </h3>
                        {/* D7b (MO2 gap 14): opens and closes on .km-collapse; the plus becomes a minus. */}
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
              <section className={styles.block} data-sec="media" ref={(el) => { secs.current.media = el; }}>
                <Head>From {first}</Head>
                <div className={styles.segmented} role="group" aria-label="Media">
                  <span className={styles.segThumb} aria-hidden="true"
                    style={{ '--k-i': Math.max(0, mediaKinds.findIndex(([k]) => k === shownKind)), '--k-n': mediaKinds.length }} />
                  {mediaKinds.map(([k, label]) => (
                    <button type="button" key={k} className={clsx(styles.seg, shownKind === k && styles.isOn)}
                      aria-pressed={shownKind === k} onClick={() => setMediaKind(k)}>
                      {label}
                    </button>
                  ))}
                </div>
                {shownKind === 'article' ? (
                  <div className={clsx(styles.articles, 'km-swap')} key="article">
                    {mediaShown.map((m) => {
                      const body = (
                        <>
                          <span className={styles.mText}>
                            <span className={styles.mTitle}>{m.title}</span>
                            {m.meta && <span className={styles.mMeta}>{metaLine(m.meta)}</span>}
                          </span>
                          {m.thumb && <RevealImg className={styles.mThumb} src={ownPicture(m.thumb)} alt="" style={{ width: 76, height: 76 }} />}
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
                                {time}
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
              {bookable && fullyBooked && (
                <a className={clsx(styles.book, styles.isWide, 'km-press')} href={whatsappUrl(tellMeText(name))} target="_blank" rel="noopener noreferrer">
                  Tell me when {first} is free
                </a>
              )}
              {bookable && !fullyBooked && (
                <>
                  <button type="button" className={styles.next} onClick={book} data-next-free="">
                    {/* D7b (MO2 gap 13): the time crosses over (.km-swap) when it changes, e.g. "Pick a time" → "Today, 8:25 PM". */}
                    <span className={styles.nextCap}>Next free</span>
                    <span className={clsx(styles.nextSlot, 'km-swap')} key={`slot:${nextValue}`}>{nextValue}</span>
                  </button>
                  <button type="button" className={clsx(styles.book, 'km-press')} onClick={book}>
                    {pack ? `Book session ${pack.sessionNo}` : 'Book now'}
                  </button>
                </>
              )}
              {!bookable && <div className={styles.next}><span className={styles.nextSlot}>{NOT_TAKING}</span></div>}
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
            onBook={bookable && !fullyBooked ? () => { setViewer(null); book(); } : undefined}
          />
        )}

        <ConcernSheet raw={concernOpen} label={concernOpen ? concernLabel(concernOpen) : ''} onClose={closeConcern} />
      </div>
    </UNSAFE_PortalProvider>
  );
}
