'use client';

/**
 * The therapist's voice intro, played the way the Therapist List Cards prototype does:
 * through a Web Audio gain node, so play and pause fade in and out instead of
 * clicking, and through an analyser, so the ring around the portrait follows the voice.
 *
 * All cards share one AudioContext and only one intro plays at a time. Every play
 * starts from the beginning; pausing lands softly and rewinds.
 *
 * A clip on another origin without CORS headers would play silently through the
 * analyser, so those play as a plain <audio> and the ring breathes on its own.
 */

import { useEffect, useRef } from 'react';

export const TICKS = 72;
const FADE_IN_S = 0.6;
const FADE_OUT_S = 0.35;

/** A soft, speech-like movement for when the real voice can't be read. */
function flutter(frame, t) {
  frame.level = 0.45 + 0.25 * Math.sin(t * 5.1) * Math.sin(t * 1.7);
  for (let i = 0; i < TICKS; i++) {
    frame.bands[i] = 0.35 + 0.3 * Math.sin(t * 6 + i * 0.5) * Math.sin(t * 2.3 + i * 0.13);
  }
  return frame;
}

let sharedContext = null;
let stopActive = null;

function audioContext() {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  if (!sharedContext || sharedContext.state === 'closed') sharedContext = new AC();
  return sharedContext;
}

const sameOrigin = (src) => {
  try { return new URL(src, window.location.href).origin === window.location.origin; } catch (_) { return false; }
};

/**
 * `options.onDuration(seconds)` (story 3.2, the profile's intro player): the clip's
 * length once the browser has read it. Asking for it loads the file's metadata
 * up front (preload "metadata"); without it nothing loads until play, as before.
 */
export function useIntroAudio(src, onEnded, options = {}) {
  const audioRef = useRef(null);
  const durationRef = useRef(options.onDuration);
  useEffect(() => { durationRef.current = options.onDuration; });
  const wantsDuration = typeof options.onDuration === 'function';
  const graph = useRef(null);
  const pauseTimer = useRef(0);
  const endedRef = useRef(onEnded);
  endedRef.current = onEnded;
  const stopImpl = useRef(() => {});
  const stopSelf = useRef(() => stopImpl.current());
  const buffers = useRef(null);
  const startedAt = useRef(0);

  useEffect(() => {
    const audio = new Audio();
    audio.preload = wantsDuration ? 'metadata' : 'none';
    if (sameOrigin(src)) audio.crossOrigin = 'anonymous';
    audio.src = src;
    const handleEnded = () => {
      audio.currentTime = 0;
      if (stopActive === stopSelf.current) stopActive = null;
      endedRef.current();
    };
    const handleMeta = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) durationRef.current?.(audio.duration);
    };
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('loadedmetadata', handleMeta);
    audioRef.current = audio;
    return () => {
      window.clearTimeout(pauseTimer.current);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('loadedmetadata', handleMeta);
      audio.pause();
      if (stopActive === stopSelf.current) stopActive = null;
      if (graph.current) {
        try {
          graph.current.source.disconnect();
          graph.current.gain.disconnect();
          graph.current.analyser.disconnect();
        } catch (_) { /* already gone */ }
      }
      graph.current = null;
      buffers.current = null;
      audioRef.current = null;
    };
  }, [src, wantsDuration]);

  const ensureGraph = () => {
    const audio = audioRef.current;
    if (!audio || !sameOrigin(src)) return null;
    if (!graph.current) {
      const ctx = audioContext();
      if (!ctx) return null;
      try {
        const gain = ctx.createGain();
        gain.gain.value = 0;
        // Analyse after the gain so the ring also eases in and out with the fades.
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.72;
        analyser.minDecibels = -88;
        analyser.maxDecibels = -22;
        const source = ctx.createMediaElementSource(audio);
        source.connect(gain).connect(analyser).connect(ctx.destination);
        graph.current = { ctx, gain, analyser, source };
      } catch (_) {
        return null;
      }
    }
    return graph.current;
  };

  const ramp = (g, to, seconds) => {
    const now = g.ctx.currentTime;
    g.gain.gain.cancelScheduledValues(now);
    g.gain.gain.setValueAtTime(g.gain.gain.value, now);
    g.gain.gain.linearRampToValueAtTime(to, now + seconds);
  };

  /** Resolves true once sound is playing, false if the browser refused. */
  const play = () => {
    const audio = audioRef.current;
    if (!audio) return Promise.resolve(false);
    if (stopActive && stopActive !== stopSelf.current) stopActive();
    stopActive = stopSelf.current;
    window.clearTimeout(pauseTimer.current);
    const g = ensureGraph();
    audio.pause();
    audio.currentTime = 0;
    if (g) {
      g.ctx.resume().catch(() => {});
      g.gain.gain.cancelScheduledValues(g.ctx.currentTime);
      g.gain.gain.setValueAtTime(0, g.ctx.currentTime);
      ramp(g, 1, FADE_IN_S);
    }
    startedAt.current = performance.now();
    if (buffers.current) buffers.current.heard = false;
    return audio.play().then(() => true).catch(() => {
      if (stopActive === stopSelf.current) stopActive = null;
      return false;
    });
  };

  const pause = () => {
    const audio = audioRef.current;
    if (stopActive === stopSelf.current) stopActive = null;
    if (!audio) return;
    const g = graph.current;
    window.clearTimeout(pauseTimer.current);
    if (!g) {
      audio.pause();
      audio.currentTime = 0;
      return;
    }
    ramp(g, 0, FADE_OUT_S);
    // After the soft landing, rewind so the next play starts from the beginning.
    pauseTimer.current = window.setTimeout(() => {
      audio.pause();
      audio.currentTime = 0;
    }, FADE_OUT_S * 1000);
  };

  stopImpl.current = () => {
    pause();
    endedRef.current();
  };

  const getProgress = useRef(() => {
    const audio = audioRef.current;
    return audio && audio.duration ? audio.currentTime / audio.duration : 0;
  }).current;

  /** Loudness plus one speech-band value per tick, mirrored so the arc stays balanced. */
  const readVoice = useRef(() => {
    const audio = audioRef.current;
    if (!audio || audio.paused) return null;
    if (!buffers.current) {
      buffers.current = {
        raw: new Float32Array(TICKS),
        frame: { level: 0, bands: new Float32Array(TICKS) },
      };
    }
    const { raw, frame } = buffers.current;
    const g = graph.current;

    // No analyser (cross-origin clip): a soft, speech-like flutter instead.
    if (!g) return flutter(frame, (performance.now() - startedAt.current) / 1000);

    /* Some phone browsers (older iOS Safari above all) play the clip but hand the
       analyser nothing but silence. If no sound has reached it a moment into playback,
       the ring falls back to the flutter rather than lying flat. */
    const sinceStart = (performance.now() - startedAt.current) / 1000;
    if (!buffers.current.heard && sinceStart > 0.9 && audio.currentTime > 0.5) return flutter(frame, sinceStart);

    const { analyser, ctx } = g;
    if (!buffers.current.freq) {
      buffers.current.freq = new Uint8Array(analyser.frequencyBinCount);
      buffers.current.wave = new Uint8Array(analyser.fftSize);
    }
    const { freq, wave } = buffers.current;
    analyser.getByteFrequencyData(freq);
    analyser.getByteTimeDomainData(wave);

    let sum = 0;
    for (let i = 0; i < wave.length; i++) {
      const v = (wave[i] - 128) / 128;
      sum += v * v;
    }
    frame.level = Math.min(1, Math.sqrt(sum / wave.length) * 4.2);
    if (frame.level > 0.02) buffers.current.heard = true;

    // Speech lives roughly between 120 Hz and 4 kHz.
    const binHz = ctx.sampleRate / analyser.fftSize;
    const lowBin = 120 / binHz;
    const highBin = 4000 / binHz;
    for (let i = 0; i < TICKS; i++) {
      const p = i / (TICKS - 1);
      const top = 1 - Math.abs(2 * p - 1); // 0 beside the button, 1 at 12 o'clock
      const pos = highBin - (highBin - lowBin) * Math.pow(top, 0.8);
      const b = Math.floor(pos);
      const f = pos - b;
      const value = ((freq[b] ?? 0) * (1 - f) + (freq[b + 1] ?? 0) * f) / 255;
      const tilt = 1 + (1 - top) * 0.9; // highs carry less energy; lift them a little
      raw[i] = Math.min(1, Math.pow(value * tilt, 1.5));
    }
    // A light neighbour blur keeps the outline flowing rather than jagged.
    for (let i = 0; i < TICKS; i++) {
      const prev = raw[Math.max(0, i - 1)];
      const next = raw[Math.min(TICKS - 1, i + 1)];
      frame.bands[i] = prev * 0.25 + raw[i] * 0.5 + next * 0.25;
    }
    return frame;
  }).current;

  return { play, pause, getProgress, readVoice };
}
