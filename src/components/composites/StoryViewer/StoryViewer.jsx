'use client';

/**
 * StoryViewer — the full-screen story and video viewer (story 3.2, EXPERIENCE ›
 * Composites; it was profile2/StoryViewer2 with its injected VIEWER2_CSS).
 *
 *   mode="story"  Figma 10945:12194 (31 Dec): glass chevron, a segment per clip
 *                 that fills as it plays, glass mute, a shade at the top and foot of
 *                 the picture, and the name alone underneath. A tap on the right third goes on, on the
 *                 left third goes back, in the middle pauses or resumes; pressing
 *                 and holding anywhere pauses until the finger lifts.
 *   mode="video"  Figma 8012:21196: one video with a glass play button and a
 *                 scrubber, the next one a swipe up (or a flick of the wheel, or
 *                 the down arrow) away, "Swipe up for the next video".
 *
 * Both draw the same shell: a card on the near-black page, the header inside it,
 * and the person with "Book a session" underneath (their 52 px photo on a 2 px
 * lime ring). The header's left button (a chevron in a story, ✕ over a video; "Close"
 * in both) is the only one that closes it, with Escape; mute sits on the right, only
 * for a clip with sound (18 Dec, S1/S2).
 *
 * What plays depends on the link:
 *   - a video file (.mp4/.webm/.mov/.m4v/.ogv) plays in the page, with real
 *     progress, mute and scrubbing;
 *   - a YouTube or Vimeo link is embedded (its own controls; a story segment runs
 *     on a timer);
 *   - anything else is offered as a link out.
 *
 * Props: items [{ title, url, thumb?, poster? }], start, mode, name, photo,
 * verified, onClose(), onBook() (no button without it), onSeen(index) (each clip
 * the visitor reaches, in story mode).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { useModalDialog } from '@/components/primitives/Sheet';
import { ms } from '@/lib/motion';
import { ownPicture } from '@/lib/youtube';
import styles from './StoryViewer.module.css';

const STORY_SECONDS = 7; // a clip we cannot time ourselves
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.67, strokeLinecap: 'round', strokeLinejoin: 'round' };
/* The speaker of Figma's volume-max (10945:12194), shared by the two story icons. */
const SPEAKER = 'M8.0286 3.63807L5.39052 6.27614C5.2464 6.42027 5.17433 6.49233 5.09024 6.54387C5.01568 6.58956 4.93439 6.62323 4.84936 6.64364C4.75345 6.66667 4.65154 6.66667 4.44772 6.66667H3C2.53329 6.66667 2.29993 6.66667 2.12167 6.75749C1.96487 6.83739 1.83739 6.96487 1.75749 7.12167C1.66667 7.29993 1.66667 7.53329 1.66667 8V12C1.66667 12.4667 1.66667 12.7001 1.75749 12.8783C1.83739 13.0351 1.96487 13.1626 2.12167 13.2425C2.29993 13.3333 2.53329 13.3333 3 13.3333H4.44772C4.65154 13.3333 4.75345 13.3333 4.84936 13.3564C4.93439 13.3768 5.01568 13.4104 5.09024 13.4561C5.17433 13.5077 5.2464 13.5797 5.39052 13.7239L8.0286 16.3619C8.38558 16.7189 8.56407 16.8974 8.71731 16.9095C8.85027 16.9199 8.98021 16.8661 9.06684 16.7647C9.16667 16.6478 9.16667 16.3954 9.16667 15.8905V4.10948C9.16667 3.60463 9.16667 3.35221 9.06684 3.23532C8.98021 3.1339 8.85027 3.08008 8.71731 3.09054C8.56407 3.1026 8.38558 3.28109 8.0286 3.63807Z';
const V = {
  close: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15" {...S} /></svg>,
  back: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 15 7.5 10l5-5" {...S} /></svg>,
  max: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.4566 4.16667C17.6377 5.80853 18.3333 7.82303 18.3333 10C18.3333 12.177 17.6377 14.1915 16.4566 15.8333M13.1211 6.66667C13.7802 7.61153 14.1667 8.76063 14.1667 10C14.1667 11.2394 13.7802 12.3885 13.1211 13.3333" {...S} /><path d={SPEAKER} {...S} /></svg>,
  off: <svg viewBox="0 0 20 20" aria-hidden="true"><path d={SPEAKER} {...S} /><path d="m13.5 7.75 4.5 4.5M18 7.75l-4.5 4.5" {...S} /></svg>,
  loud: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10.4 3.6 6.7 6.5H3.9v7h2.8l3.7 2.9V3.6Z" {...S} /><path d="M14 7a4 4 0 0 1 0 6" {...S} /><path d="M16.3 4.8a7 7 0 0 1 0 10.4" {...S} /></svg>,
  muted: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10.4 3.6 6.7 6.5H3.9v7h2.8l3.7 2.9V3.6Z" {...S} /><path d="m14 8 4 4M18 8l-4 4" {...S} /></svg>,
  play: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5-12-7.5Z" fill="currentColor" /></svg>,
  pause: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5h3.2v15H7.5zM13.3 4.5h3.2v15h-3.2z" fill="currentColor" /></svg>,
  tick: <svg viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" fill="currentColor" /><path d="m4.4 7.2 1.8 1.8 3.4-3.6" fill="none" stroke="var(--color-k-surface-media-dark)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  swipe: <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16.5v-13M5.8 7.7 10 3.5l4.2 4.2" {...S} /></svg>,
};

/* ── what kind of link is this? ──────────────────────────────────────────── */

const FILE = /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i;

/** A YouTube or Vimeo link turned into something that can be embedded, or null. */
export function embedOf(url) {
  const u = String(url || '');
  const yt = u.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,})/i);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?autoplay=1&rel=0&playsinline=1`;
  const vm = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}?autoplay=1`;
  return null;
}

/** 'file' | 'embed' | 'link' | 'none' */
export const kindOf = (url) => {
  if (!url) return 'none';
  if (FILE.test(url)) return 'file';
  return embedOf(url) ? 'embed' : 'link';
};

/* ── the viewer ──────────────────────────────────────────────────────────── */

export function StoryViewer({
  items = [], start = 0, mode = 'story', name = '', photo = '', verified = false, onClose, onBook, onSeen,
}) {
  const clips = useMemo(() => items.filter((x) => x && (x.url || x.thumb)), [items]);
  const [at, setAt] = useState(() => Math.min(Math.max(0, start), Math.max(0, clips.length - 1)));
  const [shown, setShown] = useState(false);
  const [muted, setMuted] = useState(mode === 'story');
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false); // a press-and-hold is pausing the story
  const [tapPaused, setTapPaused] = useState(false); // a centre tap paused it
  const video = useRef(null);
  const touch = useRef(0);
  /* Progress is drawn every frame straight onto the bars (no re-render). */
  const through = useRef(0); // 0–1 through the clip on screen
  const barRef = useRef(null); // the current segment's fill
  const trackFill = useRef(null);
  const trackKnob = useRef(null);
  const press = useRef({ timer: 0, held: false, x: 0, y: 0, id: -1 });
  const rootRef = useRef(null);

  const clip = clips[at] || null;
  const kind = kindOf(clip?.url);
  const story = mode === 'story';
  const running = playing && !held && !tapPaused;

  const close = useCallback(() => { setShown(false); setTimeout(() => onClose?.(), ms.page); }, [onClose]);

  /* Story 3.11: focus moves into the viewer, Tab stays inside, the page behind is
     hidden from screen readers, and focus goes back to the photo or tile that
     opened it. The viewer reads Esc itself (below), with the arrows and Space. */
  useModalDialog(rootRef, { isOpen: clips.length > 0, onClose: close, escape: false });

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

  /* Every story the visitor reaches counts as seen (the profile's ring turns
     grey once all of them have been). */
  useEffect(() => {
    if (story && clips.length) onSeen?.(at);
  }, [story, at, clips.length, onSeen]);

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
    if (running) el.play?.()?.catch?.(() => setPlaying(false));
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
      if (trackKnob.current) {
        trackKnob.current.style.left = `${(v * 100).toFixed(3)}%`;
        trackKnob.current.parentElement?.setAttribute('aria-valuenow', String(Math.round(v * 100)));
      }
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

  /* Story taps: press and hold pauses; a quick tap is read by where it lands
     (left third back, right third on, the middle pauses). A finger that moved is
     a swipe, not a tap. */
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

  /* In video mode a flick of the wheel or trackpad is one step; the next waits
     until the burst has gone quiet. A stray scroll never closes the viewer. */
  const wheelQuiet = useRef(0);
  const onWheel = (e) => {
    if (story || Math.abs(e.deltaY) < 12) return;
    const now = Date.now();
    const busy = now - wheelQuiet.current < 400;
    wheelQuiet.current = now;
    const dir = e.deltaY > 0 ? 1 : -1;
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
          poster={ownPicture(clip.poster || clip.thumb) || undefined}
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
    if (clip.thumb) return <img src={ownPicture(clip.thumb)} alt={clip.title || ''} draggable={false} />;
    return (
      <div className={styles.fallback}>
        <p>{clip.title || 'This one opens on another site.'}</p>
        {clip.url && <a className={styles.go} href={clip.url} target="_blank" rel="noopener noreferrer">Watch it</a>}
      </div>
    );
  })();

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className={clsx(styles.viewer, shown && styles.isIn, story && styles.isStory, held && styles.isHeld)}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} — ${story ? 'story' : 'video'}`}
      data-story-viewer={mode}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onWheel={onWheel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={styles.stage}>
        <div className={styles.card}>
          <div className={styles.media} key={at} data-viewer-media="">{media}</div>
          {story && <span className={styles.shade} aria-hidden="true" />}

          {/* The whole picture is one tap surface in a story (see onPressUp). */}
          {story && (
            <div
              className={styles.taps}
              onPointerDown={onPressDown}
              onPointerMove={onPressMove}
              onPointerUp={onPressUp}
              onPointerCancel={onPressUp}
              aria-hidden="true"
            />
          )}

          {story && (
            <span className={clsx(styles.paused, tapPaused && styles.isOn)} aria-hidden="true">{V.pause}</span>
          )}

          <div className={styles.head}>
            <button type="button" className={styles.round} onClick={close} aria-label="Close">
              {story ? V.back : V.close}
            </button>

            {story ? (
              <div className={styles.bars}>
                {clips.map((c, i) => (
                  <span className={styles.bar} key={c.url ? `${c.url}-${i}` : i}>
                    <em
                      ref={i === at ? barRef : undefined}
                      style={{ transform: `scaleX(${i < at ? 1 : 0})` }}
                    />
                  </span>
                ))}
              </div>
            ) : <span className={styles.spacer} />}

            {kind === 'file' ? (
              <button type="button" className={styles.round} onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute' : 'Mute'}>
                {story ? (muted ? V.off : V.max) : (muted ? V.muted : V.loud)}
              </button>
            ) : null}
          </div>

          {/* The video viewer's transport, only for a file we are playing. */}
          {!story && kind === 'file' && (
            <div className={styles.transport}>
              <button type="button" className={styles.round} onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>
                {playing ? V.pause : V.play}
              </button>
              <div
                className={styles.track}
                role="slider"
                tabIndex={0}
                aria-label="Seek"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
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

        <div className={styles.book}>
          <div className={styles.who}>
            {/* D2.2: Figma 10280:28326, a 2 px mint → amber ring (--k-gradient-ring, still) with a dark gap round a 44 px photo. */}
            <span className={styles.avatarRing} aria-hidden="true">
              {photo
                ? <img className={styles.avatar} src={photo} alt="" />
                : <span className={styles.avatar} />}
            </span>
            <span className={styles.whoText}>
              <span className={styles.name}>
                <span>{name}</span>
                {verified && (story ? <img src="/design/profile4/story-verified.svg" alt="" style={{ width: 14, height: 14 }} /> : V.tick)}
              </span>
              {!story && clip?.title && <span className={styles.cap}>{clip.title}</span>}
            </span>
          </div>
          {onBook && <button type="button" className={styles.go} onClick={() => { onBook(); }}>Book a session</button>}
        </div>

        {!story && clips.length > 1 && (
          <p className={styles.hint}>{V.swipe}Swipe up for the next video</p>
        )}
      </div>
    </div>
  );
}

export default StoryViewer;
