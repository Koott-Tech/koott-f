'use client';

/**
 * VoiceRing (composites, story 3.1; from components/home2/VoiceRing): the voice ring around the therapist's portrait, as in the Therapist List Cards prototype:
 * 72 fine radial ticks that run clockwise from just left of the play button (6 o'clock)
 * round to just right of it. While the intro plays each tick reaches out with the
 * voice (loudness plus its own speech band), the played part turns darker, and the
 * portrait swells a touch with the level. Pausing settles everything back.
 *
 * Drawn per frame on the SVG lines directly, so the card never re-renders for it.
 *
 *   const intro = useIntroAudio(src, onEnded);   // { play, pause, getProgress, readVoice }
 *   <VoiceRing playing={playing} getProgress={intro.getProgress} readVoice={intro.readVoice} portraitRef={portraitRef} />
 *
 * `portraitRef` is the element that swells with the voice (TherapistCard's frame and
 * photo); `className` is added to the <svg>. Styled by VoiceRing.module.css.
 */

import { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { TICKS } from './introAudio';
import styles from './VoiceRing.module.css';

const TICK = styles.tick;
const TICK_PLAYED = `${styles.tick} ${styles.isPlayed}`;

const RING_SIZE = 124;
/* Starts clear of the portrait ring (46) and its swell, so no tick hides behind it. */
const INNER_RADIUS = 49.5;
const BUTTON_GAP = 0.56; // radians kept clear each side of 6 o'clock for the 42 px button
const REST_LENGTH = 3;
const MAX_EXTRA = 8.5; // the loudest tick still stays inside the card
const PORTRAIT_SWELL = 0.035;

export function VoiceRing({ playing, getProgress, readVoice, portraitRef, className }) {
  const arcStart = Math.PI / 2 + BUTTON_GAP;
  const arcSpan = Math.PI * 2 - BUTTON_GAP * 2;
  const lineRefs = useRef([]);
  const lengths = useRef(Array(TICKS).fill(REST_LENGTH));
  const level = useRef(0);
  const playingRef = useRef(playing);
  const frame = useRef(0);
  playingRef.current = playing;

  useEffect(() => {
    let last = performance.now();
    const c = RING_SIZE / 2;
    const reduce = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const draw = (time) => {
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      const isPlaying = playingRef.current;
      const voice = isPlaying ? readVoice() : null;

      // Rise quickly with the voice, settle back gently.
      const follow = (cur, target, attack, release) =>
        cur + (target - cur) * (1 - Math.exp(-dt * (target > cur ? attack : release)));

      level.current = follow(level.current, voice?.level ?? 0, 9, 3.2);
      const portrait = portraitRef.current;
      if (portrait) {
        const scale = 1 + (reduce ? 0 : PORTRAIT_SWELL * level.current);
        portrait.style.transform = `scale(${scale.toFixed(4)})`;
      }

      const played = isPlaying ? Math.round(getProgress() * TICKS) : 0;
      let settled = !isPlaying && level.current < 0.002;

      for (let i = 0; i < TICKS; i++) {
        const band = reduce ? 0 : (voice?.bands[i] ?? 0);
        const energy = reduce ? 0 : 0.3 * level.current + 0.7 * band * (0.35 + 0.65 * level.current);
        const target = REST_LENGTH + MAX_EXTRA * Math.min(energy, 1);
        lengths.current[i] = follow(lengths.current[i], target, 14, 4.5);
        if (Math.abs(lengths.current[i] - target) > 0.02) settled = false;

        const line = lineRefs.current[i];
        if (!line) continue;
        const angle = arcStart + (i / (TICKS - 1)) * arcSpan;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const outer = INNER_RADIUS + lengths.current[i];
        line.setAttribute('x1', (c + cos * INNER_RADIUS).toFixed(2));
        line.setAttribute('y1', (c + sin * INNER_RADIUS).toFixed(2));
        line.setAttribute('x2', (c + cos * outer).toFixed(2));
        line.setAttribute('y2', (c + sin * outer).toFixed(2));
        line.setAttribute('class', i < played ? TICK_PLAYED : TICK);
      }

      if (settled && !isPlaying) {
        frame.current = 0;
        return;
      }
      frame.current = requestAnimationFrame(draw);
    };

    if (!frame.current) frame.current = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [playing, getProgress, readVoice, portraitRef, arcStart, arcSpan]);

  return (
    <svg
      className={clsx(styles.wave, playing && styles.isPlaying, className)}
      width={RING_SIZE}
      height={RING_SIZE}
      viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
      aria-hidden="true"
    >
      {Array.from({ length: TICKS }, (_, i) => (
        <line key={i} ref={(n) => { lineRefs.current[i] = n; }} className={TICK} />
      ))}
    </svg>
  );
}

export default VoiceRing;
