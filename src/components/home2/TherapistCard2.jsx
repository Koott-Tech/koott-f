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
/** How long the "tap to listen" hint stays before it fades away. */
export const HINT_MS = 3000;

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
  const [hintState, setHintState] = useState(hint ? 'on' : 'off'); // on → fading → off
  const audio = useRef(null);
  const playRef = useRef(null);
  const voice = t.voice || VOICE_PLACEHOLDER;
  const mins = minutesTo(nextAt);
  const immediate = mins != null && mins >= 0 && mins <= IMMEDIATE_MINUTES;
  const extra = Number(slotsOnDay) > 1 ? Number(slotsOnDay) - 1 : 0;
  const langs = t.languages || [];

  /* The hint's 3 s only start once the card is actually seen: after the preloader
     has gone (body.loaded, or html.splash-done on later pages) and with the play
     button fully on screen. Then it fades out by itself. */
  useEffect(() => {
    if (hintState !== 'on') return undefined;
    let timer = 0;
    let io = null;
    let mo = null;
    const splashGone = () => document.body.classList.contains('loaded')
      || document.documentElement.classList.contains('splash-done');
    const watch = () => {
      if (!playRef.current || typeof IntersectionObserver === 'undefined') {
        timer = window.setTimeout(() => setHintState('fading'), HINT_MS);
        return;
      }
      io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting) && !timer) {
          timer = window.setTimeout(() => setHintState('fading'), HINT_MS);
          io.disconnect();
        }
      }, { threshold: 1 });
      io.observe(playRef.current);
    };
    if (splashGone()) watch();
    else {
      mo = new MutationObserver(() => { if (splashGone()) { mo.disconnect(); mo = null; watch(); } });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    return () => { window.clearTimeout(timer); io?.disconnect(); mo?.disconnect(); };
  }, [hintState]);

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
    if (hintState === 'on') setHintState('fading');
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
    <article className="tc2">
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
            <span
              className={`tc2-hint${hintState === 'fading' ? ' is-fading' : ''}`}
              aria-hidden="true"
            >
              Tap to listen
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
            <div className="tc2-tags-row">
              {t.tags.map((tag) => <span className="tc2-tag" key={tag}>{tag}</span>)}
            </div>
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
            {avail.bolt && <img className="tc2-bolt" src="/design/card2/flash.svg" alt="" width={14} height={14} />}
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
