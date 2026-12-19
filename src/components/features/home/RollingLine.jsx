/**
 * Home's turning first line as a per-letter roll (H1b, after React Bits'
 * <SplitText> intro: splitType "chars", masked, intro only).
 *
 * Every phrase sits in one grid cell of fixed height and full width, so a change
 * moves nothing around it. The cell clips top and bottom (the mask): on a change
 * the leaving phrase's letters slide out past one edge while the next phrase's
 * letters slide in from the other, each letter a little after the one before, so
 * the swap reads as one rolling motion.
 *
 * Plain CSS on per-letter spans, no GSAP: the roll needs only a staggered
 * transform per letter, so the page ships no animation library. A phrase that
 * has not moved yet (the first one, as the server draws it) is plain text; it is
 * split into letters only once it moves.
 *
 * Screen readers get the phrase on show once, as text; the letters are hidden.
 *
 * Props: `lines` (the phrases), `on` (the index on show), `prev` (the index
 * leaving, or -1 before the first change).
 */

import clsx from 'clsx';
import s from './RollingLine.module.css';

/** Where new letters come from: 'top' (they drop in, the old ones leave downward)
    or 'bottom' (React Bits' rise: up from below, the old ones leave upward). */
export const ROLL_FROM = 'top';

/** Per-letter timing: each letter takes ROLL_MS; the stagger between letters is
    fitted to the phrase so a whole phrase lands in about 0.8–0.9 s. */
export const ROLL_MS = 500;
export const rollStagger = (chars) => Math.round(Math.min(30, Math.max(20, 400 / Math.max(1, chars - 1))));

function Phrase({ text, mode }) {
  const style = { '--chars': text.length, '--stagger': `${rollStagger(text.length)}ms` };
  if (mode === 'still') {
    return <span className={s.phrase} style={style} data-hero-line="on" aria-hidden="true">{text}</span>;
  }
  return (
    <span
      className={clsx(s.phrase, mode === 'in' ? s.isIn : s.isOut)}
      style={style}
      data-hero-line={mode === 'in' ? 'on' : undefined}
      aria-hidden="true"
    >
      {[...text].map((ch, i) => (
        <span key={i} className={s.ch} style={{ '--i': i }}>{ch}</span>
      ))}
    </span>
  );
}

export default function RollingLine({ lines, on, prev = -1 }) {
  return (
    <span className={s.lines} style={{ '--roll-from': ROLL_FROM === 'top' ? -1 : 1, '--roll-ms': `${ROLL_MS}ms` }}>
      <span className={s.srOnly}>{lines[on]}</span>
      {prev >= 0 && prev !== on && <Phrase key={lines[prev]} text={lines[prev]} mode="out" />}
      <Phrase key={lines[on]} text={lines[on]} mode={prev < 0 ? 'still' : 'in'} />
    </span>
  );
}
