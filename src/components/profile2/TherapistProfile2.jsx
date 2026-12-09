'use client';

/**
 * Therapist profile — Koott 2.0.
 *
 * Built to the Figma file "Koott 2.0" (EzLwBjoYNqTa9RMEmOfyQO), section Therapist Profile,
 * screen "Therapist profile · About" (7858:82301), drawn at 402 px. Every size, space,
 * weight and colour is taken from that screen (see profile2.css.js).
 *
 *   sticky top  back, a photo + name pill that fades in once the hero name has scrolled
 *               away, share; and the About / Sessions / Media tabs (7858:82506). Only
 *               this block sticks; the hero scrolls away as normal.
 *   hero        the ringed photo (a story ring only when there are clips), name, role, reg.
 *   about       intro video, stats, bio, qualifications, approaches, what they help with
 *               (each chip opens a short popup about it), their videos, their FAQ
 *   sessions    the next three days and their free times, how you can meet, the plans
 *               (7858:82397). Every tap opens /book/<slug> with date, time and plan filled.
 *   media       articles / videos / podcasts (7858:82464)
 *   book bar    fixed at the bottom: the next free slot and Book a session
 *
 * A block is drawn only when there is something to put in it. Until therapists publish
 * their own, stories and media come from data/demoProfileMedia (NEXT_PUBLIC_DEMO_MEDIA).
 */

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { PROFILE2_CSS } from './profile2.css';
import StoryViewer2 from './StoryViewer2';
import { therapistSlug } from '@/lib/therapistSlug';
import { scrollToY } from '@/lib/smoothScroll';
import {
  SESSION_LENGTH_LABEL, addDays, clientTimeZone, fetchSlots, fromYmd, isPsychiatristRecord, packageKind, ymd,
} from '@/lib/sessionSlots';
import { DEMO_MEDIA_ON, demoMediaFor, orderedForDemo } from '@/data/demoProfileMedia';
import ConcernSheet from './ConcernSheet';
import { openBooking } from '@/components/booking/BookingGate';

const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5001/api';

/* ── reading the record ──────────────────────────────────────────────────── */

const nameOf = (t) => t?.name || `${t?.first_name || ''} ${t?.last_name || ''}`.trim();
const firstNameOf = (t) => (nameOf(t).split(/\s+/)[0] || 'them');
const photoOf = (t) => t?.profile_picture_url || t?.cover_image_url || '';
const initials = (n) => (n || '').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '·';

const asList = (v) => {
  if (Array.isArray(v)) return v.filter(Boolean).map(String);
  if (typeof v === 'string' && v.trim()) {
    try { const j = JSON.parse(v); if (Array.isArray(j)) return j.filter(Boolean).map(String); } catch { /* plain text */ }
    return v.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
};

/** "bipolar-disorder" → "Bipolar disorder", "adhd" → "ADHD": the record keeps slugs. */
const ACRONYMS = /^(adhd|ocd|ptsd|cbt|dbt|act|emdr|lgbtq\+?)$/i;
const concernLabel = (s) => {
  const words = String(s || '').replace(/[-_]+/g, ' ').trim().split(/\s+/);
  return words.map((w, i) => (ACRONYMS.test(w) ? w.toUpperCase() : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' ');
};

const MODE_LABEL = { online: 'Video call', video: 'Video call', audio: 'Audio call', phone: 'Audio call', chat: 'Chat', in_person: 'In person', offline: 'In person' };

/** "Today, 8:25 PM" for the bar at the bottom. */
function slotLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const key = (x) => x.toLocaleDateString('en-CA');
  if (key(d) === key(new Date())) return `Today, ${time}`;
  if (key(d) === key(new Date(Date.now() + 864e5))) return `Tomorrow, ${time}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}


/* The visitor's clock: today, the next two days and the time zone. Never read
   during the server render or hydration: the server's clock and zone differ from
   the browser's, and a different day strip in the server HTML would not hydrate.
   useSyncExternalStore renders serverClock (null) on the server and while
   hydrating, then readClock. The object is kept while the day and zone stay the
   same, as useSyncExternalStore needs. */
let clockCache = null;
function readClock() {
  const today = ymd(new Date());
  const tz = clientTimeZone();
  if (!clockCache || clockCache.today !== today || clockCache.tz !== tz) {
    clockCache = { today, tz, days: [today, addDays(today, 1), addDays(today, 2)] };
  }
  return clockCache;
}
const serverClock = () => null;
const noSubscribe = () => () => {};


/* ── icons ───────────────────────────────────────────────────────────────── */

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };
const S16 = { ...S, strokeWidth: 1.5 };
const I = {
  verified: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1 9.9 2.6l2.4-.2.6 2.3 2 1.4-1 2.2 1 2.2-2 1.4-.6 2.3-2.4-.2L8 15l-1.9-1.6-2.4.2-.6-2.3-2-1.4 1-2.2-1-2.2 2-1.4.6-2.3 2.4.2L8 1Z" fill="url(#p2g)" /><path d="m5.6 8.1 1.7 1.7 3.2-3.3" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /><defs><linearGradient id="p2g" x1="0" y1="0" x2="16" y2="16"><stop stopColor="#5DC189" /><stop offset="1" stopColor="#39AC71" /></linearGradient></defs></svg>,
  play: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.3v11.4l9.2-5.7-9.2-5.7Z" fill="currentColor" /></svg>,
  /* ↗ — the chip opens a page about the concern */
  arrow: <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M4 10 10 4M5 4h5v5" {...S16} /></svg>,
  pause: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4.5h2.6v11H6.5zM10.9 4.5h2.6v11h-2.6z" fill="currentColor" /></svg>,
  chevDown: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" {...S} strokeWidth={1.6} /></svg>,
  chevRight: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5" {...S16} /></svg>,
  tick: <svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="currentColor" /><path d="m4.4 7.2 1.8 1.8 3.4-3.6" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  shield: <svg viewBox="0 0 34 34" aria-hidden="true"><path d="M17 3.2 28 7v9.3c0 6.8-4.5 11.9-11 14.5-6.5-2.6-11-7.7-11-14.5V7l11-3.8Z" fill="url(#p2v)" /><path d="m12.2 17.4 3.4 3.4 6.4-6.8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /><defs><linearGradient id="p2v" x1="6" y1="3" x2="28" y2="31"><stop stopColor="#5DC189" /><stop offset="1" stopColor="#2E7D5A" /></linearGradient></defs></svg>,
  spark: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5v15M2.5 10h15M4.7 4.7l10.6 10.6M15.3 4.7 4.7 15.3" {...S} strokeWidth={1.6} /></svg>,
  cap: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2.5 7.5 10 4.2l7.5 3.3L10 10.8 2.5 7.5Z" {...S} strokeWidth={1.6} /><path d="M5.8 9v4.2c0 1.2 1.9 2.1 4.2 2.1s4.2-.9 4.2-2.1V9" {...S} strokeWidth={1.6} /></svg>,
  phone: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.3 2.3H3.2c-.6 0-1 .5-1 1.1a10.2 10.2 0 0 0 9.4 9.4c.6 0 1.1-.4 1.1-1v-2.1l-2.4-.8-1.2 1.2a7.7 7.7 0 0 1-3.2-3.2l1.2-1.2-.8-2.4Z" {...S16} /></svg>,
  video: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14.7 5.3 11.3 8l3.4 2.7V5.3Z" {...S16} /><rect x="1.3" y="4" width="10" height="8" rx="2" {...S16} /></svg>,
  chat: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M14 7.7a5.6 5.6 0 0 1-6 5.6L4 14.7l.7-2.7A5.6 5.6 0 1 1 14 7.7Z" {...S16} /></svg>,
  pin: <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13.3 6.7c0 3.7-5.3 7.3-5.3 7.3s-5.3-3.6-5.3-7.3a5.3 5.3 0 1 1 10.6 0Z" {...S16} /><circle cx="8" cy="6.7" r="1.7" {...S16} /></svg>,
};
const MODE_ICON = { 'Video call': I.video, 'Audio call': I.phone, Chat: I.chat, 'In person': I.pin };

/* ── sessions ────────────────────────────────────────────────────────────── */

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;
const MAX_SLOTS_SHOWN = 6;
/* The day card's bar shows how open a day is; eight free starts reads as a full bar. */
const FULL_DAY = 8;

/** /book/<slug>?type=&date=&time=&plan= — the params BookingFlow reads on arrival. */
function bookUrl(base, { kind, slot, plan } = {}) {
  const q = new URLSearchParams();
  if (kind && kind !== 'individual') q.set('type', kind);
  if (slot?.date && slot?.time) { q.set('date', slot.date); q.set('time', slot.time); }
  if (plan?.id != null) q.set('plan', String(plan.id));
  const qs = q.toString();
  return qs ? `${base}?${qs}` : base;
}

/* ── the page ────────────────────────────────────────────────────────────── */

export default function TherapistProfile2({ therapist, bookHref }) {
  const router = useRouter();
  const t = therapist || {};
  const [details, setDetails] = useState(null);
  const [next, setNext] = useState(null);     // { at, slots }
  const [demoIndex, setDemoIndex] = useState(-1);
  const [packages, setPackages] = useState([]);
  const [slotMap, setSlotMap] = useState(null); // { localDay: [slot] } for the next three days
  const [day, setDay] = useState(null);
  const [tab, setTab] = useState('about');
  const [pinned, setPinned] = useState(false); // the hero name has scrolled under the sticky top
  const [openFaq, setOpenFaq] = useState(0);
  const [bioOpen, setBioOpen] = useState(false);
  const [allChips, setAllChips] = useState(false);
  const [concernOpen, setConcernOpen] = useState(null); // raw area_of_expertise value shown in the popup
  const closeConcern = useCallback(() => setConcernOpen(null), []);
  const [allApproaches, setAllApproaches] = useState(false);
  const [mediaKind, setMediaKind] = useState('article');
  const [shared, setShared] = useState(false);
  const [listening, setListening] = useState(null); // url of the podcast playing
  /* { mode: 'story' | 'video', start, items? } while a viewer is open (StoryViewer2). */
  const [viewer, setViewer] = useState(null);
  const secs = useRef({});
  const nameRef = useRef(null);
  const audio = useRef(null);

  const d = useMemo(() => ({ ...t, ...(details || {}) }), [t, details]);
  const name = nameOf(d);
  const first = firstNameOf(d);
  const slug = t.slug || therapistSlug(t);
  /* A therapist koott.in still shows but who is not taking bookings (koott-b
     `bookable: false`, by-slug only): no times, plans, price or Book button.
     Missing means bookable, as every listed record is. */
  const bookable = t.bookable !== false;
  const kind = isPsychiatristRecord(d) ? 'psychiatry_30' : 'individual';
  /* The visitor's time zone and the three days the Sessions section shows: null in
     the server HTML and while hydrating, the browser's own once hydrated (see
     readClock). Until then the strip holds three blank days of the same size. */
  const clock = useSyncExternalStore(noSubscribe, readClock, serverClock);
  const tz = clock?.tz || null;
  const days = useMemo(() => clock?.days || [], [clock]);

  useEffect(() => {
    if (!t?.id) return undefined;
    let live = true;
    (async () => {
      const [det, order, list, pk] = await Promise.all([
        fetch(`${API}/public/psychologists/${t.id}/details`).then((r) => r.json()).catch(() => null),
        bookable ? fetch(`${API}/public/psychologists/order?list=default`).then((r) => r.json()).catch(() => null) : null,
        DEMO_MEDIA_ON ? fetch(`${API}/public/psychologists`).then((r) => r.json()).catch(() => null) : null,
        bookable ? fetch(`${API}/public/psychologists/${t.id}/packages`).then((r) => r.json()).catch(() => null) : null,
      ]);
      if (!live) return;
      setDetails(det?.data?.psychologist || null);
      const row = (order?.data?.order || order?.order || []).find?.((x) => x.id === t.id || x.psychologist_id === t.id);
      if (row) setNext({ at: row.nextAvailableAt || row.next_available_at || null, slots: Number(row.slotsOnDay || row.slots_on_day || 0) });
      const ld = list?.data ?? list?.message ?? list;
      const rows = ld?.psychologists || (Array.isArray(ld) ? ld : []);
      setDemoIndex(orderedForDemo(rows).findIndex((x) => x.id === t.id));
      const pd = pk?.data ?? pk?.message ?? pk;
      setPackages((pd?.packages || (Array.isArray(pd) ? pd : [])).filter((p) => p.is_active !== false));
    })();
    return () => { live = false; };
  }, [t?.id, bookable]);

  /* Free starts for the three days the Sessions section shows — the same request and
     shape the booking calendar uses (lib/sessionSlots). */
  useEffect(() => {
    if (!t?.id || !bookable || !days.length) return undefined;
    let live = true;
    fetchSlots(API, t.id, days[0], days[2], kind, tz)
      .then((map) => { if (live) setSlotMap(map); })
      .catch(() => { if (live) setSlotMap({}); });
    return () => { live = false; };
  }, [t?.id, kind, tz, days, bookable]);

  /* What the record actually holds. Anything empty hides its block rather than
     showing the design's placeholder copy. */
  const expertise = asList(d.area_of_expertise);
  const chips = allChips ? expertise : expertise.slice(0, 5);
  const languages = asList(d.languages_json);
  const years = Number(d.experience_years) || 0;
  const price = bookable ? Number(d.price) || 0 : 0;
  const modes = [...new Set(asList(d.session_modes).map((m) => MODE_LABEL[String(m).toLowerCase()] || m))];
  const quals = [
    ['Doctorate', d.phd_college], ['M.Phil', d.mphil_college],
    ['Post-graduation', d.pg_college], ['Graduation', d.ug_college],
  ].filter(([, v]) => v && String(v).trim());
  const faqs = [1, 2, 3]
    .map((n) => ({ q: d[`faq_question_${n}`], a: d[`faq_answer_${n}`] }))
    .filter((f) => f.q && String(f.q).trim());
  const bio = String(d.description || '').trim();
  /* The three list fields arrive parsed from /details (backend utils/profileLists.js). */
  const approaches = Array.isArray(d.approaches) ? d.approaches : [];
  const shownApproaches = allApproaches ? approaches : approaches.slice(0, 3);

  /* Real media first; the demo set (data/demoProfileMedia) only fills what is empty. */
  const demo = useMemo(
    () => demoMediaFor({ slug, index: demoIndex, photo: photoOf(d) }),
    [slug, demoIndex, d],
  );
  const realVideos = Array.isArray(d.profile_videos) ? d.profile_videos : [];
  const videos = realVideos.length ? realVideos : demo.clips;
  const realMedia = Array.isArray(d.profile_media) ? d.profile_media : [];
  const allMedia = realMedia.length ? realMedia : demo.media;
  const mediaCounts = allMedia.reduce((o, m) => ({ ...o, [m.type]: (o[m.type] || 0) + 1 }), {});
  const mediaKinds = [['article', 'Articles'], ['video', 'Videos'], ['podcast', 'Podcasts']]
    .filter(([k]) => mediaCounts[k]);
  const hasMedia = mediaKinds.length > 0;
  const shownKind = mediaKinds.some(([k]) => k === mediaKind) ? mediaKind : mediaKinds[0]?.[0];
  const mediaShown = allMedia.filter((m) => m.type === shownKind);
  /* What the two viewers play: the hello first, then their videos. */
  const intro = d.intro_video_url
    ? [{ title: `Meet ${first}`, url: d.intro_video_url, thumb: d.intro_video_thumb || photoOf(d) }]
    : [];
  const clips = [...intro, ...videos];

  /* Sessions: three days, their free starts, and the plans for this session type. */
  const now = Date.now();
  const daySlots = (key) => (slotMap?.[key] || []).filter((s) => new Date(s.startsAt).getTime() > now);
  const openDay = day && daySlots(day).length ? day : days.find((k) => daySlots(k).length) || null;
  const shownSlots = openDay ? daySlots(openDay).slice(0, MAX_SLOTS_SHOWN) : [];
  const earliest = days.map(daySlots).flat()[0] || null;
  const ofKind = packages.filter((p) => packageKind(p).kind === kind);
  const singles = ofKind.filter((p) => packageKind(p).sessions === 1).sort((a, b) => a.price - b.price);
  const single = singles[0] || null;
  const unit = Number(single?.price) || price;
  const packs = ofKind.filter((p) => packageKind(p).sessions > 1)
    .sort((a, b) => packageKind(a).sessions - packageKind(b).sessions);
  const saving = (p) => Math.max(Math.round(unit * packageKind(p).sessions - Number(p.price || 0)), 0);
  const bestPack = packs.reduce((b, p) => (!b || saving(p) > saving(b) ? p : b), null);
  const perSession = packs.length ? Math.min(...packs.map((p) => Number(p.price) / packageKind(p).sessions)) : 0;
  const hasSessions = bookable && (slotMap !== null || unit > 0 || packs.length > 0 || modes.length > 0);
  const tabs = [['about', 'About'], hasSessions && ['sessions', 'Sessions'], hasMedia && ['media', 'Media']].filter(Boolean);

  const reg = d.registration_number || d.reg_no || '';
  const href = bookHref || `/book/${therapistSlug(t)}`;
  const nextLabel = slotLabel(next?.at) || (earliest ? slotLabel(earliest.startsAt) : '');

  /* ── sticky top: the photo + name pill, and scroll-spy for the tabs ── */

  /* A rootMargin must be a plain, non-negative length. */
  const px = (n) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);

  /* Where the sticky block ends: the site header (--tpf-top), the 56 header, the 52 tabs. */
  const stickyEnd = useCallback(() => {
    // Where the tabs rest once stuck (their sticky top + height), not where they are now.
    const el = secs.current.top;
    if (!el) return 108;
    return (parseFloat(getComputedStyle(el).top) || 0) + el.getBoundingClientRect().height;
  }, []);

  /* The pill fades in once the hero name has gone under the sticky header. */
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

  /* The tab indicator follows the section at the top of the reading area: a band just
     under the sticky tabs. */
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const keys = tabs.map(([k]) => k);
    const seen = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { const k = e.target.dataset.sec; if (e.isIntersecting) seen.add(k); else seen.delete(k); });
      // The lowest section reaching into the band wins, so a short last section (Media)
      // still lights up when the page cannot scroll it any higher.
      const at = [...keys].reverse().find((k) => seen.has(k));
      if (at) setTab((was) => (was === at ? was : at));
    }, { rootMargin: `-${px(stickyEnd()) + 1}px 0px -60% 0px`, threshold: 0 });
    keys.forEach((k) => secs.current[k] && io.observe(secs.current[k]));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tabs.map(([k]) => k).join(), stickyEnd]);

  const goTo = useCallback((key) => {
    const el = secs.current[key];
    if (!el) return;
    setTab(key);
    // Through lib/smoothScroll, so it eases with Lenis instead of fighting it.
    scrollToY(el.getBoundingClientRect().top + window.scrollY - stickyEnd());
  }, [stickyEnd]);

  const share = useCallback(async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) await navigator.share({ title: name, url });
      else { await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 1800); }
    } catch { /* the client closed the sheet */ }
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

  return (
    <div className="tpf">
      <style dangerouslySetInnerHTML={{ __html: PROFILE2_CSS }} />

      <div className="tpf-wrap">
        {/* ── sticky top, part 1: back, the photo + name pill, share ── */}
        <div className={`tpf-bar${pinned ? ' is-pinned' : ''}`} ref={(el) => { secs.current.bar = el; }}>
          <button type="button" className="tpf-round" onClick={() => router.back()} aria-label="Go back">
            <img src="/design/profile/back.svg" width="20" height="20" alt="" />
          </button>
          <button type="button" className="tpf-pill" onClick={() => scrollToY(0)}
            aria-hidden={!pinned} tabIndex={pinned ? 0 : -1}>
            {photoOf(d) ? <img src={photoOf(d)} alt="" /> : <span className="tpf-pill-i">{initials(name)}</span>}
            <span>{name}</span>
          </button>
          <button type="button" className="tpf-round" onClick={share} aria-label={shared ? 'Link copied' : 'Share this profile'}>
            <img src="/design/profile/share.svg" width="20" height="20" alt="" />
          </button>
        </div>

        <header className="tpf-hero">
          <div className="tpf-avatar-wrap">
            {/* The ring is a story ring, drawn only when there is something behind it. */}
            {clips.length > 0 ? (
              <button
                type="button"
                className="tpf-avatar-open"
                onClick={() => setViewer({ mode: 'story', start: 0 })}
                aria-label={`Watch ${first}'s story`}
              >
                <span className="tpf-avatar has-story">
                  {photoOf(d)
                    ? <img src={photoOf(d)} alt={name} />
                    : <span className="tpf-initials">{initials(name)}</span>}
                </span>
              </button>
            ) : (
              <div className="tpf-avatar">
                {photoOf(d)
                  ? <img src={photoOf(d)} alt={name} />
                  : <span className="tpf-initials">{initials(name)}</span>}
              </div>
            )}
          </div>
          <div className="tpf-intro">
            <h1 className="tpf-name" ref={nameRef}>{name}</h1>
            {d.designation && <span className="tpf-role">{d.designation}</span>}
            {reg && <span className="tpf-reg">{I.verified}Reg. No: {reg}</span>}
          </div>
        </header>

        <div className="tpf-sheet">
          <div className="tpf-handle"><span /></div>

          {/* ── sticky top, part 2: the tabs ── */}
          <div className="tpf-tabs" role="tablist" ref={(el) => { secs.current.top = el; }}>
            {tabs.map(([key, label]) => (
              <button type="button" role="tab" key={key} aria-selected={tab === key}
                className={`tpf-tab${tab === key ? ' is-on' : ''}`} onClick={() => goTo(key)}>
                <span>{label}</span><i />
              </button>
            ))}
          </div>

          {/* One scroll, three sections. */}
          <div className="tpf-about" data-sec="about" ref={(el) => { secs.current.about = el; }}>
              {/* intro video + the three numbers */}
              <div className="tpf-top">
                {d.intro_video_url && (
                  <button type="button" className="tpf-meet" onClick={() => setViewer({ mode: 'video', start: 0 })}>
                    <img className="tpf-meet-thumb" src={d.intro_video_thumb || photoOf(d)} alt="" />
                    <span className="tpf-meet-text">
                      <span className="tpf-meet-title">Meet {first}</span>
                      {bookable && <span className="tpf-meet-sub">A short hello before you book</span>}
                    </span>
                    <span className="tpf-play">{I.play}</span>
                  </button>
                )}
                {(years > 0 || languages.length > 0 || price > 0) && (
                  <div className="tpf-stats">
                    {years > 0 && (
                      <div className="tpf-stat"><b>{years}+ yrs</b><span>Experience</span></div>
                    )}
                    {years > 0 && languages.length > 0 && <span className="tpf-stat-div" />}
                    {languages.length > 0 && (
                      <div className="tpf-stat"><b>{languages[0]}</b><span>{languages.slice(1).join(', ') || 'Spoken'}</span></div>
                    )}
                    {languages.length > 0 && price > 0 && <span className="tpf-stat-div" />}
                    {price > 0 && (
                      <div className="tpf-stat"><b>₹{price.toLocaleString('en-IN')}</b><span>Starts from</span></div>
                    )}
                  </div>
                )}
              </div>

              {bio && (
                <section className="tpf-sec" style={{ gap: 12 }}>
                  <div className="tpf-sec-head"><h2 className="tpf-h2">About {first}</h2></div>
                  <div className="tpf-bio">
                    <p className={bioOpen ? '' : 'is-clamped'}>{bio}</p>
                    {bio.length > 150 && (
                      <button type="button" onClick={() => setBioOpen((v) => !v)}>{bioOpen ? 'Read less' : 'Read more'}</button>
                    )}
                  </div>
                </section>
              )}

              {quals.length > 0 && (
                <section className="tpf-sec" style={{ gap: 8 }}>
                  <div className="tpf-sec-head"><h2 className="tpf-h2">Qualifications</h2></div>
                  <div className="tpf-rows">
                    {quals.map(([label, place]) => (
                      <div className="tpf-row is-qual" key={label}>
                        <span className="tpf-row-ic">{I.cap}</span>
                        <span className="tpf-row-text">
                          <span className="tpf-row-title">{label}</span>
                          <span className="tpf-row-sub">{place}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {approaches.length > 0 && (
                <section className="tpf-sec" style={{ gap: 8 }}>
                  <div className="tpf-sec-head"><h2 className="tpf-h2">Approaches I use</h2></div>
                  <div className="tpf-rows">
                    {shownApproaches.map((a) => (
                      <div className="tpf-row" key={a.title}>
                        <span className="tpf-row-ic">{I.spark}</span>
                        <span className="tpf-row-text">
                          <span className="tpf-row-title">{a.title}</span>
                          {a.note && <span className="tpf-row-sub">{a.note}</span>}
                        </span>
                      </div>
                    ))}
                  </div>
                  {!allApproaches && approaches.length > 3 && (
                    <button type="button" className="tpf-link" onClick={() => setAllApproaches(true)}>View more</button>
                  )}
                </section>
              )}

              {chips.length > 0 && (
                <section className="tpf-sec" style={{ gap: 16 }}>
                  <div className="tpf-sec-head"><h2 className="tpf-h2">Can help you with</h2></div>
                  <div className="tpf-chips">
                    {chips.map((c) => (
                      <button key={c} type="button" className="tpf-chip" aria-haspopup="dialog" onClick={() => setConcernOpen(c)}>
                        {concernLabel(c)}{I.arrow}
                      </button>
                    ))}
                    {!allChips && expertise.length > 5 && (
                      <button type="button" className="tpf-chip is-more" onClick={() => setAllChips(true)}>
                        +{expertise.length - 5} more
                      </button>
                    )}
                  </div>
                </section>
              )}

              {videos.length > 0 && (
                <section className="tpf-sec" style={{ gap: 16 }}>
                  <div className="tpf-sec-head"><h2 className="tpf-h2">See how {first} works</h2></div>
                  <div className="tpf-rail">
                    {videos.map((v, i) => (
                      <button type="button" className="tpf-tile" key={v.title}
                        onClick={() => setViewer({ mode: 'video', start: intro.length + i })}>
                        <img className="tpf-tile-thumb" src={v.thumb || photoOf(d)} alt="" />
                        <span>{v.title}</span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {faqs.length > 0 && (
                <section className="tpf-sec" style={{ gap: 4 }}>
                  <div className="tpf-sec-head"><h2 className="tpf-h2">You might be wondering</h2></div>
                  <div className="tpf-faq">
                    {faqs.map((f, i) => (
                      <div className={`tpf-faq-row${openFaq === i ? ' is-open' : ''}`} key={f.q}>
                        <button type="button" className="tpf-q" aria-expanded={openFaq === i}
                          onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                          <span>{f.q}</span>{I.chevDown}
                        </button>
                        {openFaq === i && f.a && <p className="tpf-a">{f.a}</p>}
                      </div>
                    ))}
                  </div>
                </section>
              )}
          </div>

          {/* ── Sessions (Figma 7858:82397): three days and their times, how you can
              meet, and the plans. Every tap opens booking with the choice filled in. ── */}
          {hasSessions && (
            <>
              <div className="tpf-break" />
              <div className="tpf-sessions" data-sec="sessions" ref={(el) => { secs.current.sessions = el; }}>
                <section className="tpf-sec" style={{ gap: 20 }}>
                  <div className="tpf-sec-head">
                    <h2 className="tpf-h2">Next available</h2>
                    <Link className="tpf-see" href={bookUrl(href, { kind })}>All dates</Link>
                  </div>
                  <div className="tpf-picker">
                    <div className="tpf-days">
                      {!days.length && [0, 1, 2].map((i) => (
                        <button type="button" key={i} disabled className="tpf-day is-full" aria-hidden="true" tabIndex={-1}>
                          <b>{'\u00a0'}</b>
                          <span>{'\u00a0'}</span>
                        </button>
                      ))}
                      {days.map((k) => {
                        const n = daySlots(k).length;
                        const date = fromYmd(k);
                        const label = k === days[0] ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' });
                        return (
                          <button type="button" key={k} disabled={!n}
                            className={`tpf-day${!n ? ' is-full' : ''}${k === openDay ? ' is-on' : ''}`}
                            onClick={() => setDay(k)} aria-pressed={k === openDay}
                            aria-label={`${label} ${date.getDate()}: ${n ? `${n} free` : 'no times free'}`}>
                            <b>{label}</b>
                            <span>{date.getDate()}</span>
                            {n > 0 && <i><em style={{ transform: `scaleX(${Math.min(1, n / FULL_DAY)})` }} /></i>}
                          </button>
                        );
                      })}
                      <Link className="tpf-viewall" href={bookUrl(href, { kind })}>
                        View all<img src="/design/profile/arrow-right.svg" width="16" height="16" alt="" />
                      </Link>
                    </div>
                    {shownSlots.length > 0 ? (
                      <div className="tpf-slots" key={openDay}>
                        {shownSlots.map((s) => (
                          <Link className="tpf-slot" key={s.startsAt} href={bookUrl(href, { kind, slot: s })}>{s.label}</Link>
                        ))}
                      </div>
                    ) : (
                      <p className="tpf-none">
                        {slotMap === null ? 'Looking for free times…' : 'No free times in the next three days. View all for later dates.'}
                      </p>
                    )}
                  </div>
                </section>

                {modes.length > 0 && (
                  <section className="tpf-sec" style={{ gap: 16 }}>
                    <div className="tpf-sec-head"><h2 className="tpf-h2">How you can meet</h2></div>
                    <div className="tpf-modes">
                      {modes.map((m) => <span className="tpf-mode" key={m}>{MODE_ICON[m] || I.video}{m}</span>)}
                    </div>
                  </section>
                )}

                {(unit > 0 || packs.length > 0) && (
                  <section className="tpf-sec" style={{ gap: 20 }}>
                    <div className="tpf-sec-head"><h2 className="tpf-h2">Session plans</h2></div>
                    <div className="tpf-plans">
                      {unit > 0 && (
                        <Link className="tpf-plan" href={bookUrl(href, { kind, slot: single ? earliest : null, plan: single })}>
                          <span className="tpf-plan-text">
                            <b>Single session</b>
                            <small>{SESSION_LENGTH_LABEL[kind]} · audio or video</small>
                          </span>
                          <span className="tpf-plan-price">{inr(unit)}</span>
                          <img src="/design/profile/chevron-right.svg" width="16" height="16" alt="" />
                        </Link>
                      )}
                      {packs.length > 0 && (
                        <Link className="tpf-plan" href={bookUrl(href, { kind, slot: earliest, plan: bestPack })}>
                          <span className="tpf-plan-text">
                            <b>{[...new Set(packs.map((p) => packageKind(p).sessions))].join(' or ')} session packs</b>
                            {saving(bestPack) > 0
                              ? <small className="is-save">Save up to {inr(saving(bestPack))} on a {packageKind(bestPack).sessions} session pack</small>
                              : <small>Book several sessions at once</small>}
                          </span>
                          <span className="tpf-plan-price">from {inr(perSession)}</span>
                          <img src="/design/profile/chevron-right.svg" width="16" height="16" alt="" />
                        </Link>
                      )}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}

          {/* ── Media (Figma 7858:82464): hidden altogether when there is nothing in it ── */}
          {hasMedia && (
            <>
              <div className="tpf-break" />
              <div className="tpf-media" data-sec="media" ref={(el) => { secs.current.media = el; }}>
                <div className="tpf-sec-head"><h2 className="tpf-h2">Writing and media</h2></div>
                <div className="tpf-switch">
                  {mediaKinds.map(([k, label]) => (
                    <button type="button" key={k} onClick={() => setMediaKind(k)} aria-pressed={shownKind === k}
                      className={`tpf-swc${shownKind === k ? ' is-on' : ''}`}>
                      {label}<b>{mediaCounts[k]}</b>
                    </button>
                  ))}
                </div>
                <div className="tpf-panel" key={shownKind}>
                  {mediaShown.map((m) => {
                    const playing = m.type === 'podcast' && listening === m.url;
                    const body = (
                      <>
                        <span className="tpf-mcard-text">
                          <span className="tpf-mtype">{playing ? 'Playing' : m.type}</span>
                          <span className="tpf-mtitle">{m.title}</span>
                          {m.meta && <span className="tpf-mmeta">{m.meta}</span>}
                        </span>
                        {m.thumb && (
                          <span className="tpf-mthumb-wrap">
                            <img className="tpf-mthumb" src={m.thumb} alt="" />
                            {m.type !== 'article' && <span className="tpf-mplay">{playing ? I.pause : I.play}</span>}
                          </span>
                        )}
                      </>
                    );
                    if (m.type === 'video' || m.type === 'podcast') {
                      return <button type="button" className="tpf-mcard" key={m.title} onClick={() => openMedia(m)}>{body}</button>;
                    }
                    // With no url there is nowhere to go, so it is not drawn as a link.
                    return m.url ? (
                      <a className="tpf-mcard" key={m.title} href={m.url}>{body}</a>
                    ) : (
                      <div className="tpf-mcard" key={m.title}>{body}</div>
                    );
                  })}
                </div>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <audio ref={audio} preload="none" onEnded={() => setListening(null)} hidden />
              </div>
            </>
          )}

          {/* ── Koott Verified ── */}
          <section className="tpf-verified">
            <span className="tpf-badge"><span className="tpf-badge-core">{I.shield}</span></span>
            <h2 className="tpf-h2">Koott Verified</h2>
            <div className="tpf-checks">
              {['Licensed', 'Interviewed', 'Reviewed'].map((c) => (
                <span className="tpf-check" key={c}>{I.tick}{c}</span>
              ))}
            </div>
            <p>Every therapist is checked by our clinical team before they join.</p>
            <Link className="tpf-link" href="/about-us">How we choose therapists</Link>
          </section>

          <div className="tpf-spacer" />
        </div>

      <div className="tpf-bookbar">
        <div className="tpf-bookbar-in">
          {bookable ? (
            <>
              <div className="tpf-next">
                <span className="tpf-next-cap">Next available</span>
                <span className="tpf-next-line">
                  <span className="tpf-next-slot">{nextLabel || 'Pick a time'}</span>
                  {next?.slots > 1 && <span className="tpf-next-pill">+{next.slots - 1} slots</span>}
                </span>
              </div>
              <button type="button" className="tpf-book" onClick={() => openBooking(router, href)}>Book a session</button>
            </>
          ) : (
            <div className="tpf-next">
              <span className="tpf-next-slot">Not taking new bookings</span>
            </div>
          )}
        </div>
      </div>
      </div>

      {viewer && (
        <StoryViewer2
          items={viewer.items || clips}
          start={viewer.start}
          mode={viewer.mode}
          name={name}
          photo={photoOf(d)}
          verified={!!reg}
          onClose={() => setViewer(null)}
          onBook={bookable ? () => { setViewer(null); openBooking(router, href); } : undefined}
        />
      )}

      <ConcernSheet raw={concernOpen} label={concernOpen ? concernLabel(concernOpen) : ''} onClose={closeConcern} />
    </div>
  );
}
