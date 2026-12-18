'use client';

/**
 * Therapist profile — the 12 Dec full page (story 3.2, P6), Figma 7858:80652
 * (drawn at 402), with Availability from 7858:82733 and the viewers from
 * 7981:20859 / 8012:21196. It was profile2/TherapistProfile2 with its injected
 * PROFILE2_CSS; it now reads TherapistProfile.module.css and the tokens.
 *
 *   hero          back and share, the clover-and-wordmark watermark in glass, the 150 px photo on its
 *                 story ring, name and role; the REG. NO band (not drawn without
 *                 a number)
 *   tabs          Overview / About / Media / Availability: a tap scrolls to the
 *                 section, and the tab follows the section being read
 *   Overview      audio intro, Experience and Starts from, Speaks, the concern
 *                 lines, Can help you with (Individual / Couple / Sexual / Child),
 *                 Approaches I use, Qualifications, How you can meet
 *   About         About {first}, See how {first} works, You might be wondering
 *   Media         Articles / Videos / Podcasts (hidden with none)
 *   Availability  today and the next two days (IST) and their free times
 *   book bar      Next available in · {day, time}, and Book a session
 *
 * A block is drawn only when there is something to put in it. Until therapists
 * publish their own, stories and media come from data/demoProfileMedia
 * (NEXT_PUBLIC_DEMO_MEDIA). Every time and day is Asia/Kolkata.
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { UNSAFE_PortalProvider } from 'react-aria';
import clsx from 'clsx';

import { StoryViewer } from '@/components/composites/StoryViewer';
import { VOICE_PLACEHOLDER } from '@/components/composites/TherapistCard';
import { openBooking } from '@/components/features/booking/BookingGate';
import { therapistSlug } from '@/lib/therapistSlug';
import { goBack } from '@/lib/clientJourney';
import { scrollToY } from '@/lib/smoothScroll';
import { IST, addDays, dayKey, fetchSlots, isPsychiatristRecord } from '@/lib/sessionSlots';
import { whenLabel } from '@/lib/nextAvailable';
import { DEMO_MEDIA_ON, demoMediaFor, orderedForDemo } from '@/data/demoProfileMedia';
import { publicApi } from '@/lib/api/public';
import { track } from '@/analytics';
import ConcernSheet from './ConcernSheet';
import IntroPlayer from './IntroPlayer';
import {
  asList, bookUrl, concernLabel, concernLines, durationOf, faqs as faqsOf, firstNameOf, helpSegments, initials,
  meetModes, nameOf, photoOf, qualifications, startsFrom,
} from './profileData';
import { markSeen, storyId, useStoriesSeen } from './storiesSeen';
import styles from './TherapistProfile.module.css';

/* Today and the next two days in IST. Never read during the server render or
   hydration (the server's day can differ from the visitor's moment): null there,
   then the days once hydrated. Kept while the day stays the same. */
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
const FULL_DAY = 8; // eight free starts reads as a full bar on a day card
const MEDIA_KINDS = [['article', 'Articles'], ['video', 'Videos'], ['podcast', 'Podcasts']];

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.67, strokeLinecap: 'round', strokeLinejoin: 'round' };
const I = {
  back: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} /></svg>,
  share: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17.5 10v3.5c0 1.4 0 2.1-.27 2.64a2.5 2.5 0 0 1-1.1 1.09c-.53.27-1.23.27-2.63.27h-7c-1.4 0-2.1 0-2.64-.27a2.5 2.5 0 0 1-1.09-1.1C2.5 15.6 2.5 14.9 2.5 13.5V10M13.33 5.83 10 2.5m0 0L6.67 5.83M10 2.5v10" {...S} /></svg>,
  chevDown: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" {...S} /></svg>,
  arrowRight: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.33 8h9.34m0 0L8 3.33M12.67 8 8 12.67" {...S} strokeWidth={1.33} /></svg>,
  play: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.3v11.4l9.2-5.7-9.2-5.7Z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5h2.6v11H6.5zM10.9 4.5h2.6v11h-2.6z" fill="currentColor" /></svg>,
  headphones: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3v5ZM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3v5Z" {...S} strokeWidth={2} /></svg>,
};

/** A section's heading row. */
const Head = ({ children, end }) => (
  <div className={styles.secHead}>
    <h2 className={styles.h2}>{children}</h2>
    {end}
  </div>
);

export default function TherapistProfile({ therapist, bookHref }) {
  const router = useRouter();
  const t = useMemo(() => therapist || {}, [therapist]);
  const rootRef = useRef(null);
  const [details, setDetails] = useState(null);
  const [next, setNext] = useState(null); // { at }
  const [demoIndex, setDemoIndex] = useState(-1);
  const [packages, setPackages] = useState([]);
  const [slotMap, setSlotMap] = useState(null); // { istDay: [slot] } for the three days
  const [day, setDay] = useState(null);
  const [tab, setTab] = useState('overview');
  const [pinned, setPinned] = useState(false);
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
  const audio = useRef(null);

  const d = useMemo(() => ({ ...t, ...(details || {}) }), [t, details]);
  const name = nameOf(d);
  const first = firstNameOf(d);
  const photo = photoOf(d);
  const slug = t.slug || therapistSlug(t);
  /* A therapist koott.in still shows but who is not taking bookings (koott-b
     `bookable: false`): no times, price or Book button. Missing means bookable. */
  const bookable = t.bookable !== false;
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
        publicApi.therapists.details(t.id).catch(() => null),
        bookable ? publicApi.therapists.orderBody('default').catch(() => null) : null,
        DEMO_MEDIA_ON ? publicApi.therapists.listBody().catch(() => null) : null,
        bookable ? publicApi.therapists.packagesBody(t.id).catch(() => null) : null,
      ]);
      if (!live) return;
      setDetails(det?.data?.psychologist || null);
      const row = (order?.data?.order || order?.order || []).find?.((x) => x.id === t.id || x.psychologist_id === t.id);
      if (row) setNext({ at: row.nextAvailableAt || row.next_available_at || null });
      const ld = list?.data ?? list?.message ?? list;
      const rows = ld?.psychologists || (Array.isArray(ld) ? ld : []);
      setDemoIndex(orderedForDemo(rows).findIndex((x) => x.id === t.id));
      const pd = pk?.data ?? pk?.message ?? pk;
      setPackages((pd?.packages || (Array.isArray(pd) ? pd : [])).filter((p) => p.is_active !== false));
    })();
    return () => { live = false; };
  }, [t?.id, bookable]);

  /* Free starts for the three days Availability shows, keyed by IST day. */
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
  const expertise = asList(d.area_of_expertise);
  const segments = helpSegments(expertise, { psychiatrist });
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
  const approaches = Array.isArray(d.approaches) ? d.approaches : [];
  const shownApproaches = allApproaches ? approaches : approaches.slice(0, APPROACHES_SHOWN);
  const reg = String(d.registration_number || d.reg_no || '').trim();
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

  /* Availability: three IST days and their free starts. */
  const daySlots = (key) => slotMap?.[key] || [];
  const openDay = day && daySlots(day).length ? day : days.find((k) => daySlots(k).length) || null;
  const shownSlots = openDay ? daySlots(openDay) : [];
  const earliest = days.map(daySlots).flat()[0] || null;
  const href = bookHref || `/book/${therapistSlug(t)}`;
  const nextAt = next?.at || earliest?.startsAt || null;
  const nextLabel = clock ? whenLabel(nextAt, IST) : '';

  const tabs = [
    ['overview', 'Overview'],
    ['about', 'About'],
    hasMedia && ['media', 'Media'],
    bookable && ['availability', 'Availability'],
  ].filter(Boolean);
  const hasAbout = bio || videos.length > 0 || faqList.length > 0;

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
    const io = new IntersectionObserver(([e]) => {
      setPinned(!e.isIntersecting && e.boundingClientRect.top < top);
    }, { rootMargin: `-${top}px 0px 0px 0px`, threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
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

  const book = (to = href) => openBooking(router, to);

  /* ── the photo on its ring ── */
  const ringState = !hasStories || seen ? 'still' : 'turning';
  const portrait = (
    <span className={styles.avatar} data-ring={ringState}>
      <span className={styles.ring} aria-hidden="true">
        <span className={clsx(styles.ringTurn, ringState === 'turning' && 'km-loop-ring')} />
      </span>
      <span className={styles.photo}>
        {photo
          ? <img src={photo} alt={hasStories ? '' : name} style={{ width: '100%', height: '100%' }} />
          : <span className={styles.initials}>{initials(name)}</span>}
      </span>
    </span>
  );

  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={styles.page} data-k-skin="dec12" data-therapist-profile="" ref={rootRef}>
        <div className={styles.wrap}>
          {/* ── back, the name pill once the name has scrolled away, share ── */}
          <div className={clsx(styles.bar, pinned && styles.isPinned)} ref={(el) => { secs.current.bar = el; }}>
            <button type="button" className={styles.round} onClick={() => goBack(router, '/book-malayali-psychologists')} aria-label="Go back">{I.back}</button>
            <button type="button" className={styles.pill} onClick={() => scrollToY(0)} aria-hidden={!pinned} tabIndex={pinned ? 0 : -1}>
              {photo ? <img src={photo} alt="" style={{ width: 26, height: 26 }} /> : <span className={styles.pillInitials}>{initials(name)}</span>}
              <span>{name}</span>
            </button>
            <button type="button" className={styles.round} onClick={share} aria-label={shared ? 'Link copied' : 'Share this profile'}>{I.share}</button>
          </div>

          <header className={styles.hero}>
            <div className={styles.portrait}>
              <span className={styles.watermark} aria-hidden="true">
                <img src="/design/profile3/watermark.svg" alt="" style={{ width: 468.365, height: 357.749 }} />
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
            <nav className={styles.tabs} aria-label="Profile sections" ref={(el) => { secs.current.tabs = el; }}>
              {tabs.map(([key, label]) => (
                <button type="button" key={key} className={clsx(styles.tab, tab === key && styles.isOn)}
                  aria-current={tab === key ? 'true' : undefined} onClick={() => goTo(key)}>
                  <span>{label}</span><i aria-hidden="true" />
                </button>
              ))}
            </nav>

            {/* ── Overview ── */}
            <div className={styles.overview} data-sec="overview" ref={(el) => { secs.current.overview = el; }}>
              <div className={styles.introBlock}>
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
                    {segments.map((s) => (
                      <button type="button" key={s.key} className={clsx(styles.seg, shownSegment?.key === s.key && styles.isOn)}
                        aria-pressed={shownSegment?.key === s.key}
                        onClick={() => { setSegment(s.key); setAllChips(false); }}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
                <div className={styles.chips}>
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

            {quals.length > 0 && (
              <section className={styles.block}>
                <Head>Qualifications</Head>
                <ul className={styles.rows}>
                  {quals.map((q) => (
                    <li className={styles.row} key={q.title}>
                      <span className={styles.rowIcon}><img src="/design/profile3/qual-cap.svg" alt="" style={{ width: 20, height: 20 }} /></span>
                      <span className={styles.rowText}>
                        <span className={styles.rowTitle}>{q.title}</span>
                        <span className={styles.rowSub}>{q.sub}</span>
                      </span>
                    </li>
                  ))}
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
                            <img src={v.thumb || photo} alt="" style={{ width: '100%', height: '100%' }} />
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
                        {openFaq === i && f.a && <p className={styles.a}>{f.a}</p>}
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
                  {mediaKinds.map(([k, label]) => (
                    <button type="button" key={k} className={clsx(styles.seg, shownKind === k && styles.isOn)}
                      aria-pressed={shownKind === k} onClick={() => setMediaKind(k)}>
                      {label} ({mediaCounts[k]})
                    </button>
                  ))}
                </div>
                {shownKind === 'article' ? (
                  <div className={styles.articles} key="article">
                    {mediaShown.map((m) => {
                      const body = (
                        <>
                          <span className={styles.mText}>
                            <span className={styles.mType}>Article</span>
                            <span className={styles.mTitle}>{m.title}</span>
                            {m.meta && <span className={styles.mMeta}>{m.meta}</span>}
                          </span>
                          {m.thumb && <img className={styles.mThumb} src={m.thumb} alt="" style={{ width: 64, height: 64 }} />}
                        </>
                      );
                      return m.url
                        ? <a className={styles.mCard} key={m.title} href={m.url}>{body}</a>
                        : <div className={styles.mCard} key={m.title}>{body}</div>;
                    })}
                  </div>
                ) : (
                  <div className={styles.grid} key={shownKind}>
                    {mediaShown.map((m) => {
                      const playing = m.type === 'podcast' && listening === m.url;
                      const time = durationOf(m);
                      return (
                        <button type="button" className={styles.gTile} key={m.title} onClick={() => openMedia(m)}
                          aria-label={m.type === 'podcast' ? `${playing ? 'Pause' : 'Play'} ${m.title}` : `Watch ${m.title}`}>
                          <span className={styles.gThumb}>
                            {m.thumb && <img src={m.thumb} alt="" style={{ width: '100%', height: '100%' }} />}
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

            {/* ── Availability (Figma 7858:82733): three IST days and their times ── */}
            {bookable && (
              <section className={clsx(styles.block, styles.avail)} data-sec="availability" ref={(el) => { secs.current.availability = el; }}>
                <Head end={<Link className={styles.see} href={bookUrl(href, { kind })}>All dates</Link>}>Next available</Head>
                <div className={styles.picker}>
                  <div className={styles.days}>
                    {!days.length && [0, 1, 2].map((i) => (
                      <span key={i} className={clsx(styles.day, styles.isBlank)} aria-hidden="true"><b>{' '}</b><span>{' '}</span></span>
                    ))}
                    {days.map((k) => {
                      const n = daySlots(k).length;
                      const noon = new Date(`${k}T12:00:00+05:30`);
                      const word = k === days[0] ? 'Today' : noon.toLocaleDateString('en-GB', { timeZone: IST, weekday: 'short' });
                      const date = Number(k.slice(8, 10));
                      const full = slotMap !== null && !n;
                      return (
                        <button type="button" key={k} disabled={!n}
                          className={clsx(styles.day, full && styles.isFull, k === openDay && styles.isOn)}
                          onClick={() => setDay(k)} aria-pressed={k === openDay}>
                          <b>{word}</b>{' '}
                          <span>{date}</span>
                          <span className={styles.sr}>{n ? `: ${n} free` : ': no times free'}</span>
                          {n > 0 && <i><em style={{ transform: `scaleX(${Math.min(1, n / FULL_DAY)})` }} /></i>}
                          {full && <small className={styles.fullPill}>Full</small>}
                        </button>
                      );
                    })}
                    <Link className={styles.viewAll} href={bookUrl(href, { kind })}>
                      View all{I.arrowRight}
                    </Link>
                  </div>
                  {shownSlots.length > 0 ? (
                    <div className={styles.slots} key={openDay}>
                      {shownSlots.map((s) => (
                        <button type="button" className={styles.slot} key={s.startsAt} onClick={() => book(bookUrl(href, { kind, slot: s }))}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className={styles.none}>
                      {slotMap === null ? 'Looking for free times…' : 'No free times in the next three days. View all for later dates.'}
                    </p>
                  )}
                </div>
              </section>
            )}

            <div className={styles.spacer} />
          </div>

          {/* ── the bar at the bottom (a card beside the page from 1024) ── */}
          <div className={styles.bookbar}>
            <div className={styles.bookbarIn}>
              {bookable ? (
                <>
                  <div className={styles.next}>
                    <span className={styles.nextCap}>Next available in</span>
                    <span className={styles.nextSlot}>
                      {nextLabel || 'Pick a time'}
                      {nextLabel && <img src="/design/profile3/flash.svg" alt="" style={{ width: 14, height: 14 }} />}
                    </span>
                  </div>
                  <button type="button" className={styles.book} onClick={() => book()}>
                    <span className={clsx(styles.sheen, 'km-loop-sheen')} aria-hidden="true" />
                    <span className={styles.bookLabel}>Book a session</span>
                  </button>
                </>
              ) : (
                <div className={styles.next}><span className={styles.nextSlot}>Not taking new bookings</span></div>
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
