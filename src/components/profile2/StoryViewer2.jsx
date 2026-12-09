'use client';

/**
 * The therapist profile's two full-screen viewers (Koott 2.0):
 *
 *   mode="story"  Figma 7981:20859 — segments across the top that fill as each clip plays.
 *                 A tap on the right third goes on, on the left third goes back, in the
 *                 middle pauses or resumes; pressing and holding anywhere pauses until
 *                 the finger lifts (without the browser's long-press video menu).
 *   mode="video"  Figma 8012:21196 — one video with play/pause and a scrubber, and the
 *                 next one a swipe up (or a flick of the wheel, or the down arrow) away.
 *
 * Both are the same shell, so they are one component: a card on a near-black page, the
 * header inside it, and the therapist with "Book a session" underneath.
 *
 * What actually plays depends on the link the therapist has on their profile:
 *   - a video file (.mp4/.webm/.mov/.m4v/.ogv) plays in the page, with real progress,
 *     mute and scrubbing;
 *   - a YouTube or Vimeo link is embedded, which we cannot drive from here — so its
 *     transport and mute are not drawn, and a story segment runs on a timer instead;
 *   - anything else is offered as a link out rather than pretended to play.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { VIEWER2_CSS } from './viewer2.css';

const STORY_SECONDS = 7;   // a clip we cannot time ourselves
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.67, strokeLinecap: 'round', strokeLinejoin: 'round' };
const V = {
  back: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} /></svg>,
  close: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" {...S} /></svg>,
  loud: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10.4 3.6 6.7 6.5H3.9v7h2.8l3.7 2.9V3.6Z" {...S} /><path d="M14 7a4 4 0 0 1 0 6" {...S} /><path d="M16.3 4.8a7 7 0 0 1 0 10.4" {...S} /></svg>,
  muted: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10.4 3.6 6.7 6.5H3.9v7h2.8l3.7 2.9V3.6Z" {...S} /><path d="m14 8 4 4M18 8l-4 4" {...S} /></svg>,
  play: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5h3.2v15H7.5zM13.3 4.5h3.2v15h-3.2z" fill="currentColor" /></svg>,
  tick: <svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="currentColor" /><path d="m4.4 7.2 1.8 1.8 3.4-3.6" fill="none" stroke="#0D1310" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  swipe: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16.5v-13M5.8 7.7 10 3.5l4.2 4.2" {...S} /></svg>,
};

/* ── what kind of link is this? ──────────────────────────────────────────── */

const FILE = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;

/** A YouTube or Vimeo link turned into something that can be embedded, or null. */
function embedOf(url) {
  const u = String(url || '');
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&playsinline=1`;
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}?autoplay=1`;
  return null;
}

const kindOf = (url) => {
  if (!url) return 'none';
  if (FILE.test(url)) return 'file';
  return embedOf(url) ? 'embed' : 'link';
};

/* ── the viewer ──────────────────────────────────────────────────────────── */

export default function StoryViewer2({
  items = [], start = 0, mode = 'story', name = '', photo = '', verified = false, onClose, onBook,
}) {
  const clips = useMemo(() => items.filter((x) => x && (x.url || x.thumb)), [items]);
  const [at, setAt] = useState(() => Math.min(Math.max(0, start), Math.max(0, clips.length - 1)));
  const [shown, setShown] = useState(false);
  const [muted, setMuted] = useState(mode === 'story');
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);     // a press-and-hold is pausing the story
  const [tapPaused, setTapPaused] = useState(false); // a centre tap paused it
  const video = useRef(null);
  const touch = useRef(0);
  /* Progress is drawn every frame straight onto the bars (no re-render), so they glide
     instead of stepping four times a second with timeupdate. */
  const through = useRef(0);   // 0–1 through the clip on screen
  const barRef = useRef(null); // the current segment's fill
  const trackFill = useRef(null);
  const trackKnob = useRef(null);
  const press = useRef({ timer: 0, held: false, x: 0, y: 0, id: -1 });

  const clip = clips[at] || null;
  const kind = kindOf(clip?.url);
  const story = mode === 'story';
  const running = playing && !held && !tapPaused;

  const close = useCallback(() => { setShown(false); setTimeout(() => onClose?.(), 220); }, [onClose]);

  const go = useCallback((step) => {
    setAt((i) => {
      const n = i + step;
      if (n < 0) return 0;
      if (n >= clips.length) { close(); return i; }
      return n;
    });
    through.current = 0;
    setTapPaused(false);
    setPlaying(true);
  }, [clips.length, close]);

  /* fade in, hold the page still behind, and the keys */
  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(true));
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(1);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') go(-1);
      if (e.key === ' ') {
        e.preventDefault();
        if (story) setTapPaused((p) => !p);
        else setPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(t);
      window.removeEventListener('keydown', key);
      document.body.style.overflow = was;
    };
  }, [close, go, story]);

  /* The file plays only while nothing is holding it. */
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (running) el.play?.().catch(() => setPlaying(false));
    else el.pause?.();
  }, [running, at]);

  /* One frame loop draws progress. A file reports its own clock; anything we cannot
     time (an embed, a still) runs on STORY_SECONDS and moves the story on at the end. */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const paint = (p) => {
      const v = Math.min(1, Math.max(0, p));
      if (barRef.current) barRef.current.style.transform = `scaleX(${v.toFixed(4)})`;
      if (trackFill.current) trackFill.current.style.transform = `scaleX(${v.toFixed(4)})`;
      if (trackKnob.current) trackKnob.current.style.left = `${(v * 100).toFixed(3)}%`;
    };
    const frame = (now) => {
      const dt = (now - last) / 1000;
      last = now;
      const el = video.current;
      if (kind === 'file' && el) {
        if (el.duration) through.current = el.currentTime / el.duration;
      } else if (story && running) {
        through.current += dt / STORY_SECONDS;
        if (through.current >= 1) { go(1); return; }
      }
      paint(through.current);
      raf = requestAnimationFrame(frame);
    };
    paint(through.current);
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [kind, story, running, at, go]);

  const seek = (e) => {
    const el = video.current;
    if (!el?.duration) return;
    const box = e.currentTarget.getBoundingClientRect();
    const to = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    el.currentTime = to * el.duration;
    through.current = to;
  };

  /* Story taps. Press and hold anywhere on the picture pauses, the way a story does, and
     letting go carries on. A quick tap is read by where it lands: left third back, right
     third on, the middle pauses or resumes. A finger that moved is a swipe, not a tap. */
  const HOLD_MS = 180;
  const onPressDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const pr = press.current;
    clearTimeout(pr.timer);
    pr.held = false;
    pr.x = e.clientX;
    pr.y = e.clientY;
    pr.id = e.pointerId;
    pr.timer = setTimeout(() => { pr.held = true; setHeld(true); }, HOLD_MS);
  };
  const onPressMove = (e) => {
    const pr = press.current;
    if (e.pointerId !== pr.id || pr.held) return;
    if (Math.abs(e.clientX - pr.x) > 10 || Math.abs(e.clientY - pr.y) > 10) {
      clearTimeout(pr.timer);
      pr.id = -1;
    }
  };
  const onPressUp = (e) => {
    const pr = press.current;
    clearTimeout(pr.timer);
    if (pr.held) {
      pr.held = false;
      pr.id = -1;
      setHeld(false);
      return;
    }
    if (e.type !== 'pointerup' || e.pointerId !== pr.id) { pr.id = -1; return; }
    pr.id = -1;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    if (x < 0.3) go(-1);
    else if (x > 0.7) go(1);
    else setTapPaused((p) => !p);
  };

  useEffect(() => () => clearTimeout(press.current.timer), []);

  /* swipe up for the next video, down for the one before */
  const onTouchStart = (e) => { touch.current = e.touches[0].clientY; };
  const onTouchEnd = (e) => {
    const moved = touch.current - (e.changedTouches[0]?.clientY ?? touch.current);
    if (Math.abs(moved) > 60) go(moved > 0 ? 1 : -1);
  };

  /* In video mode a flick of the wheel or trackpad is one step. A trackpad sends a burst
     of events per flick, so the next step waits until the burst has gone quiet. */
  const wheelQuiet = useRef(0);
  const onWheel = (e) => {
    if (story || Math.abs(e.deltaY) < 12) return;
    const now = Date.now();
    const busy = now - wheelQuiet.current < 400;
    wheelQuiet.current = now;
    const dir = e.deltaY > 0 ? 1 : -1;
    /* A stray scroll must not close the viewer: the wheel stops at the last video. */
    if (!busy && at + dir < clips.length) go(dir);
  };

  if (!clips.length) return null;

  const media = (() => {
    if (kind === 'file') {
      return (
        <video
          key={clip.url + at}
          ref={video}
          src={clip.url}
          poster={clip.poster || clip.thumb || undefined}
          autoPlay
          playsInline
          muted={muted}
          disablePictureInPicture
          disableRemotePlayback
          controlsList="nodownload nofullscreen noremoteplayback noplaybackrate"
          onEnded={() => (story ? go(1) : setPlaying(false))}
          onClick={() => !story && setPlaying((p) => !p)}
        />
      );
    }
    if (kind === 'embed') {
      return <iframe src={embedOf(clip.url)} title={clip.title || name} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
    }
    if (clip.thumb) return <img src={clip.thumb} alt={clip.title || ''} draggable={false} />;
    return (
      <div className="svw-fallback">
        <p>{clip.title || 'This one opens on another site.'}</p>
        {clip.url && <a className="svw-go" href={clip.url} target="_blank" rel="noopener noreferrer">Watch it</a>}
      </div>
    );
  })();

  return (
    <div
      className={`svw${shown ? ' is-in' : ''}${story ? ' is-story' : ''}${held ? ' is-held' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} — ${story ? 'story' : 'video'}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onWheel={onWheel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <style dangerouslySetInnerHTML={{ __html: VIEWER2_CSS }} />

      <div className="svw-stage">
        <div className="svw-card">
          <div className="svw-media" key={at}>{media}</div>

          {/* The whole picture is one tap surface in a story (see onPressUp). */}
          {story && (
            <div
              className="svw-taps"
              onPointerDown={onPressDown}
              onPointerMove={onPressMove}
              onPointerUp={onPressUp}
              onPointerCancel={onPressUp}
              aria-hidden="true"
            />
          )}

          {story && (
            <span className={`svw-paused${tapPaused ? ' is-on' : ''}`} aria-hidden="true">{V.pause}</span>
          )}

          <div className="svw-head">
            <button type="button" className="svw-round" onClick={close} aria-label="Close">
              {story ? V.back : V.close}
            </button>

            {story && (
              <div className="svw-bars">
                {clips.map((c, i) => (
                  <span className="svw-bar" key={c.url ? `${c.url}-${i}` : i}>
                    <em
                      ref={i === at ? barRef : undefined}
                      style={{ transform: `scaleX(${i < at ? 1 : 0})` }}
                    />
                  </span>
                ))}
              </div>
            )}
            {!story && <span style={{ flex: 1 }} />}

            {kind === 'file' ? (
              <button type="button" className="svw-round" onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute' : 'Mute'}>
                {muted ? V.muted : V.loud}
              </button>
            ) : <span style={{ width: 40, flex: 'none' }} />}
          </div>

          {/* The video viewer's transport. An embed plays in its own player, which has
              its own controls, so this is only drawn for a file we are playing. */}
          {!story && kind === 'file' && (
            <div className="svw-transport">
              <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>
                {playing ? V.pause : V.play}
              </button>
              <div
                className="svw-track"
                role="slider"
                tabIndex={0}
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={100}
                onClick={seek}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                    e.preventDefault();
                    const el = video.current;
                    if (el?.duration) el.currentTime += e.key === 'ArrowRight' ? 5 : -5;
                  }
                }}
              >
                <i />
                <em ref={trackFill} />
                <b ref={trackKnob} />
              </div>
            </div>
          )}
        </div>

        <div className="svw-book">
          <div className="svw-who">
            {photo
              ? <img className="svw-avatar" src={photo} alt="" />
              : <span className="svw-avatar" />}
            <span style={{ minWidth: 0 }}>
              <span className="svw-name">
                <span>{name}</span>
                {verified && V.tick}
              </span>
              {clip?.title && <span className="svw-cap">{clip.title}</span>}
            </span>
          </div>
          {onBook && <button type="button" className="svw-go" onClick={() => { onBook(); }}>Book a session</button>}
        </div>

        {!story && clips.length > 1 && (
          <p className="svw-hint">{V.swipe}Swipe up for the next video</p>
        )}
      </div>
    </div>
  );
}
