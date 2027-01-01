'use client';

/**
 * The profile's audio intro (story 3.2, requirement 7; Figma 7858:80652 "Meet
 * wrap"): a white pill with the glass play button (D11.3: the listing card's icon
 * swap and turned-over gradient while it plays), 45 waveform bars that fill as
 * the clip plays, and its length read from the file (while it plays, how far in it
 * is; 31 Dec, Figma 10905:8629); under it the "Hear {first}"
 * tab. It plays through the shared useIntroAudio, so starting it stops any other
 * intro on the page (and the other way round).
 */

import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { useIntroAudio } from '@/components/composites/VoiceRing/introAudio';
import { WAVE, clock } from './profileData';
import styles from './TherapistProfile.module.css';

export function IntroPlayer({ src, first }) {
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [at, setAt] = useState(0); // whole seconds in, while it plays
  const bars = useRef(null);
  const { play, pause, getProgress } = useIntroAudio(src, () => setPlaying(false), { onDuration: setSeconds });

  /* The played bars follow the clip, painted straight onto the row (no re-render). */
  useEffect(() => {
    const row = bars.current;
    if (!row) return undefined;
    const paint = (p) => {
      const lit = Math.round(p * WAVE.length);
      [...row.children].forEach((b, i) => { b.dataset.on = i < lit || (i === 0) ? 'true' : 'false'; });
    };
    if (!playing) { paint(0); return undefined; }
    let raf = 0;
    const frame = () => {
      const p = getProgress();
      paint(p);
      setAt(Math.floor(p * seconds)); // the same second again renders nothing
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, getProgress, seconds]);

  const toggle = () => {
    if (playing) { pause(); setPlaying(false); return; }
    play().then((ok) => setPlaying(ok));
  };

  return (
    <div className={styles.meet}>
      <div className={styles.meetPill}>
        <button type="button" className={styles.meetPlay} onClick={toggle}
          aria-label={playing ? `Pause ${first}'s voice intro` : `Play ${first}'s voice intro`} aria-pressed={playing}>
          {/* D11.3: both icons stay drawn and swap with a turn, as on the listing card. */}
          <span className={clsx(styles.meetIcon, styles.meetIconPlay)} aria-hidden="true">
            <img src="/design/profile3/play-audio.svg" alt="" style={{ width: 18, height: 18 }} />
          </span>
          <span className={clsx(styles.meetIcon, styles.meetIconPause)} aria-hidden="true">
            <img src="/design/card2/pause.svg" alt="" style={{ width: 18, height: 18 }} />
          </span>
        </button>
        <div className={styles.wave} ref={bars} aria-hidden="true">
          {WAVE.map((h, i) => (
            <i key={i} data-on={i === 0 ? 'true' : 'false'} style={{ height: h }} />
          ))}
        </div>
        <span className={styles.meetTime}>{playing && seconds ? clock(at) || '0:00' : clock(seconds)}</span>
      </div>
      <span className={styles.hear}>
        <img className={styles.hearTab} src="/design/profile5/hear-tab.svg" alt="" style={{ width: 269.355, height: 28 }} />
        <span className={styles.hearLabel}>Hear {first}</span>
      </span>
    </div>
  );
}

export default IntroPlayer;
