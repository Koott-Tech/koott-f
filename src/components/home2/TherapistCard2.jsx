'use client';

/**
 * Therapist card — Koott 2.0 (Figma "Home (WIP)" 7858:79927, card 8043:32090).
 *
 * Every size here is the Figma one at 402 px: the card is 362 wide with 6 of padding,
 * a tinted panel on top (the tint follows the therapist's kind) and the stats, next
 * free time and Book now below it.
 *
 * Availability comes from /api/public/psychologists/order, which answers with the next
 * free start and how many free starts are left on that day, so the card needs no
 * request of its own:
 *   within an hour   ⚡ Immediate Availability · "Within 16 min"
 *   later            "Next available" · "Today, 8:25 PM" · "+2 slots"
 */

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { whenLabel } from '@/lib/nextAvailable';
import VoiceRing, { TICKS } from './VoiceRing';

/** Koott has no recorded introductions yet: every card plays this short clip. */
export const VOICE_PLACEHOLDER = '/audio/voice-placeholder.m4a';
/** Set once the visitor has played a voice note or closed the "tap to listen" hint;
    after that the hint never comes back in this browser. */
export const HINT_KEY = 'koott_listen_hint_dismissed';
/** Marquee speed for the concern pills, px per second. */
const MARQUEE_PX_S = 28;

/* One observer for every card: a card off screen gets data-off, which pauses its
   looping animations (sheen, bolt glint, marquee, halo) in CSS. Thirty-odd cards each
   running loops nobody can see was costing frames while scrolling. Written straight to
   the element, so it never re-renders the card. */
let offscreenIO = null;
const watchOnScreen = (el) => {
  if (!el || typeof IntersectionObserver === 'undefined') return () => {};
  if (!offscreenIO) {
    offscreenIO = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.toggleAttribute('data-off', !e.isIntersecting));
    }, { rootMargin: '120px 0px' });
  }
  el.setAttribute('data-off', '');
  offscreenIO.observe(el);
  return () => offscreenIO?.unobserve(el);
};

const hintDismissed = () => {
  try { return localStorage.getItem(HINT_KEY) === '1'; } catch (_) { return false; }
};
const rememberHintDismissed = () => {
  try { localStorage.setItem(HINT_KEY, '1'); } catch (_) { /* private mode: shows again next visit */ }
};

/**
 * The concern pills. When they don't fit they run as a slow, endless marquee: the set
 * is drawn twice and the track slides by exactly one set, so the loop has no seam.
 * It only moves while the card is on screen, stops under a hovering pointer, and
 * under reduced motion the row is a plain swipeable strip instead.
 */
function ConcernMarquee({ tags }) {
  const box = useRef(null);
  const set = useRef(null);
  const [run, setRun] = useState(false);
  const [dur, setDur] = useState(0);
  const [seen, setSeen] = useState(false);
  const key = tags.join('|');

  useEffect(() => {
    const el = box.current;
    const one = set.current;
    if (!el || !one || typeof ResizeObserver === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const measure = () => {
      const w = one.getBoundingClientRect().width; // one set, its trailing gap included
      const fits = w <= el.clientWidth + 1;
      setRun(!fits);
      if (!fits) setDur(w / MARQUEE_PX_S);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(one);
    measure();
    return () => ro.disconnect();
  }, [key]);

  useEffect(() => {
    const el = box.current;
    if (!run || !el || typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: '40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [run]);

  return (
    <div className={`tc2-tags-row${run ? ' is-marquee' : ''}`} ref={box}>
      <div
        className={`tc2-tags-track${run && seen ? ' is-running' : ''}`}
        style={run ? { '--tc2-marquee': `${dur.toFixed(2)}s` } : undefined}
      >
        <span className="tc2-tags-set" ref={set}>
          {tags.map((tag) => <span className="tc2-tag" key={tag}>{tag}</span>)}
        </span>
        {run && (
          <span className="tc2-tags-set" aria-hidden="true">
            {tags.map((tag) => <span className="tc2-tag" key={tag}>{tag}</span>)}
          </span>
        )}
      </div>
    </div>
  );
}

/** "Within 16 min" while the next start is inside the hour; the card calls that immediate. */
const IMMEDIATE_MINUTES = 60;
const minutesTo = (iso) => {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  return Number.isNaN(ms) ? null : Math.round(ms / 60000);
};

export default function TherapistCard2({ t, nextAt, slotsOnDay, profileHref, bookHref, hint = false }) {
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(0); // ticks of the ring already played
  // off → on → fading → off. Starts off so the server and first paint agree; it comes
  // up once the splash has gone, unless this browser has already dismissed it.
  const [hintState, setHintState] = useState('off');
  const audio = useRef(null);
  const cardRef = useRef(null);
  useEffect(() => watchOnScreen(cardRef.current), []);
  const playRef = useRef(null);
  const voice = t.voice || VOICE_PLACEHOLDER;
  const mins = minutesTo(nextAt);
  const immediate = mins != null && mins >= 0 && mins <= IMMEDIATE_MINUTES;
  const extra = Number(slotsOnDay) > 1 ? Number(slotsOnDay) - 1 : 0;
  const langs = t.languages || [];

  /* The hint shows once per browser and stays until the visitor plays a voice note or
     closes it with ✕. It waits for the preloader to lift (body.loaded, or
     html.splash-done on later pages) so its entrance is actually seen. */
  useEffect(() => {
    if (!hint || hintDismissed()) return undefined;
    let mo = null;
    const splashGone = () => document.body.classList.contains('loaded')
      || document.documentElement.classList.contains('splash-done');
    if (splashGone()) setHintState('on');
    else {
      mo = new MutationObserver(() => { if (splashGone()) { mo.disconnect(); mo = null; setHintState('on'); } });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    return () => mo?.disconnect();
  }, [hint]);

  const dismissHint = () => {
    rememberHintDismissed();
    setHintState((h) => (h === 'on' ? 'fading' : h));
  };

  /* Unmount once the 0.6 s fade is over, even where transitionend never comes
     (background tabs, reduced motion). */
  useEffect(() => {
    if (hintState !== 'fading') return undefined;
    const id = window.setTimeout(() => setHintState('off'), 700);
    return () => window.clearTimeout(id);
  }, [hintState]);

  /* Stop the clip if the card leaves the page. */
  useEffect(() => () => { audio.current?.pause(); }, []);

  const toggleVoice = () => {
    if (hintState === 'on') dismissHint();
    if (!audio.current) {
      audio.current = new Audio(voice);
      /* timeupdate (about 4 a second) moves the ring; each tick's colour change
         is eased in CSS, so the sweep still looks continuous. */
      audio.current.addEventListener('timeupdate', () => {
        const a = audio.current;
        if (a.duration > 0) setPlayed(Math.min(TICKS, Math.ceil((a.currentTime / a.duration) * TICKS)));
      });
      audio.current.addEventListener('ended', () => {
        setPlaying(false);
        setPlayed(0);
      });
    }
    if (playing) {
      audio.current.pause();
      setPlaying(false);
      return;
    }
    /* Only one card speaks at a time. */
    window.dispatchEvent(new CustomEvent('koott:voice', { detail: audio.current }));
    audio.current.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  };

  useEffect(() => {
    const onOther = (e) => {
      if (e.detail !== audio.current && audio.current && !audio.current.paused) {
        audio.current.pause();
        setPlaying(false);
      }
    };
    window.addEventListener('koott:voice', onOther);
    return () => window.removeEventListener('koott:voice', onOther);
  }, []);

  const avail = immediate
    ? { label: 'Next available in', value: mins <= 1 ? 'Under a minute' : `${mins} min`, bolt: true }
    : { label: 'Next available', value: whenLabel(nextAt) || 'Ask for a time', bolt: false };

  /* Koott new branding, card 10095:8335: a round portrait in a soft ring with the voice
     note's play button sitting on its lower edge, name and role beside it, the concern
     pills sliding under a fade into "View Profile", the three stat tiles, and a lime
     Book now with a slow sheen across it. */
  return (
    <article className="tc2" ref={cardRef}>
      <div className="tc2-head">
        <div className="tc2-avatar">
          <span className="tc2-photo">
            {t.photo
              ? <img src={t.photo} alt="" width={80} height={80} loading="lazy" />
              : <span className="tc2-photo-fallback" aria-hidden="true">{(t.name || '?').charAt(0)}</span>}
            <img className="tc2-ring" src="/design/card2/ring.svg" alt="" width={92} height={92} aria-hidden="true" />
            <VoiceRing played={played} playing={playing} shown={playing || played > 0} />
          </span>
          <button
            type="button"
            ref={playRef}
            className={`tc2-play${playing ? ' is-playing' : ''}`}
            onClick={toggleVoice}
            aria-pressed={playing}
            aria-label={playing ? `Pause ${t.name}'s introduction` : `Play ${t.name}'s introduction`}
          >
            {hintState !== 'off' && <span className={`tc2-halo${hintState === 'fading' ? ' is-fading' : ''}`} aria-hidden="true" />}
            {playing
              ? <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><rect x="4" y="3" width="3.5" height="12" rx="1" fill="#1C5A3E" /><rect x="10.5" y="3" width="3.5" height="12" rx="1" fill="#1C5A3E" /></svg>
              : <img src="/design/card2/play.svg" alt="" width={18} height={18} />}
          </button>
          {hintState !== 'off' && (
            <span className={`tc2-hint${hintState === 'fading' ? ' is-fading' : ''}`}>
              <span aria-hidden="true">Tap to listen</span>
              <button type="button" className="tc2-hint-x" onClick={dismissHint} aria-label="Dismiss the listen hint">
                <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /></svg>
              </button>
            </span>
          )}
        </div>
        <div className="tc2-who">
          <span className="tc2-name">{t.name}</span>
          {t.role && <span className="tc2-role">{t.role}</span>}
        </div>
      </div>

      <div className="tc2-body">
        <div className="tc2-row">
          <div className="tc2-tags">
            <ConcernMarquee tags={t.tags} />
          </div>
          <Link className="tc2-profile" href={profileHref}>
            View Profile
            <img src="/design/card2/chevron.svg" alt="" width={16} height={16} />
          </Link>
        </div>
        <i className="tc2-rule" aria-hidden="true" />
        <div className="tc2-stats">
          <div className="tc2-stat">
            <span className="tc2-stat-l">Experience</span>
            <span className="tc2-stat-v">{t.years ? `${t.years}+ yrs` : '—'}</span>
          </div>
          <div className="tc2-stat">
            <span className="tc2-stat-l">Language</span>
            <span className="tc2-stat-v">
              {langs[0] || 'Malayalam'}
              {langs.length > 1 && <small>+{langs.length - 1}</small>}
            </span>
          </div>
          <div className="tc2-stat">
            <span className="tc2-stat-l">Per session</span>
            <span className="tc2-stat-v">{t.price ? `₹${t.price.toLocaleString('en-IN')}` : '—'}</span>
          </div>
        </div>
      </div>

      <i className="tc2-rule is-low" aria-hidden="true" />

      <div className="tc2-avail">
        <div className="tc2-avail-l">
          <span className="tc2-avail-label">{avail.label}</span>
          <span className="tc2-avail-row">
            {avail.bolt && (
              <span className="tc2-bolt" aria-hidden="true">
                <img src="/design/card2/flash.svg" alt="" width={14} height={14} />
              </span>
            )}
            <span className="tc2-avail-v">{avail.value}</span>
            {!immediate && extra > 0 && (
              <span className="tc2-slots">+{extra} slot{extra === 1 ? '' : 's'}</span>
            )}
          </span>
        </div>
        <Link className="tc2-book" href={bookHref}>Book now</Link>
      </div>
    </article>
  );
}
