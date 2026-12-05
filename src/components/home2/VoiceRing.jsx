'use client';

/**
 * Circular waveform around the therapist's portrait (Figma "Waveform ring · 35%
 * progress placeholder", 10095:8342): fine radial ticks of varying length in a
 * 95.32 px ring, the played part in #9CA49F and the rest in #F0F3F1.
 *
 * While the voice note plays, every tick breathes (a CSS scale, staggered so it
 * reads as a live waveform) and the played colour sweeps clockwise from the top.
 */

const SIZE = 95.32;
const C = SIZE / 2;
const R_IN = 42.9; // inner end of every tick, as in the Figma ring
export const TICKS = 64;

/* Fixed, seeded lengths so the ring looks the same on the server and the client.
   Integer maths only (Math.sin rounds differently in Node and browsers, which
   would trip hydration), rounded to 0.01 px. */
const LENGTHS = Array.from({ length: TICKS }, (_, i) => {
  const r = ((i * 2654435761) >>> 0) % 1000 / 1000;
  return Math.round((1.4 + r * 3.2 + (i % 4 === 0 ? 0.6 : 0)) * 100) / 100;
});
const Y1 = Math.round((C - R_IN) * 100) / 100;

export default function VoiceRing({ played = 0, playing = false, shown = false }) {
  return (
    <svg
      className={`tc2-wave${shown ? ' is-shown' : ''}${playing ? ' is-playing' : ''}`}
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      width={SIZE}
      height={SIZE}
      aria-hidden="true"
    >
      {LENGTHS.map((len, i) => (
        <g key={i} transform={`rotate(${(i * 360) / TICKS} ${C} ${C})`}>
          <line
            x1={C} y1={Y1} x2={C} y2={Math.round((Y1 - len) * 100) / 100}
            stroke={i < played ? '#9CA49F' : '#F0F3F1'}
            style={{ animationDelay: `${-((i * 137) % 900)}ms` }}
          />
        </g>
      ))}
    </svg>
  );
}
