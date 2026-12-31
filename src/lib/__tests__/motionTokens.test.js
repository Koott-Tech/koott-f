/**
 * src/app/motion.css (--km-*) and src/lib/motion.js mirror each other (MOTION.md;
 * story 1.6, requirement 5). Every --km-* token in motion.css's :root has its
 * one JS name with the same value, so the two files can never drift apart.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ease, easeCss, marqueeSpeed, ms, pageShift } from '@/lib/motion';

const css = fs.readFileSync(path.join(process.cwd(), 'src/app/motion.css'), 'utf8');
const root = css.match(/:root\s*{([\s\S]*?)\n}/)[1].replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = Object.fromEntries(
  [...root.matchAll(/(--km-[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
);

const camel = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const bezier = (s) => s.match(/^cubic-bezier\(([^)]*)\)$/)?.[1].split(',').map(Number);

/** The JS value a --km-* token mirrors, and how to compare them. */
function mirrorOf(name) {
  if (name.startsWith('--km-dur-')) return { js: ms[camel(name.slice('--km-dur-'.length))], css: (v) => Number(v.replace(/ms$/, '')) };
  if (name === '--km-stagger') return { js: ms.stagger, css: (v) => Number(v.replace(/ms$/, '')) };
  if (name === '--km-marquee-speed') return { js: marqueeSpeed, css: Number };
  if (name === '--km-page-shift') return { js: pageShift, css: (v) => Number(v.replace(/px$/, '')) };
  if (name.startsWith('--km-ease-')) return { js: easeCss[camel(name.slice('--km-ease-'.length))], css: (v) => v };
  return { js: undefined, css: (v) => v };
}

describe('motion.css and lib/motion.js', () => {
  it('reads the tokens', () => {
    expect(Object.keys(tokens).length).toBeGreaterThan(15);
  });

  it.each(Object.entries(tokens))('%s has its JS twin with the same value', (name, value) => {
    const { js, css: read } = mirrorOf(name);
    expect(js).toBeDefined();
    expect(read(value)).toEqual(js);
  });

  it('every cubic-bezier curve matches its motion/react control points', () => {
    for (const [name, value] of Object.entries(tokens)) {
      const points = bezier(value);
      if (!points) continue;
      const key = camel(name.slice('--km-ease-'.length));
      expect([name, ease[key]]).toEqual([name, points]);
      expect([name, easeCss[key]]).toEqual([name, value]);
    }
  });

  it('holds the 12 Dec loops and the curtain lift (story 1.6)', () => {
    expect(tokens['--km-dur-ring-turn']).toBe('8000ms');
    expect(tokens['--km-marquee-speed']).toBe('30');
    expect(tokens['--km-dur-sheen']).toBe('4000ms');
    expect(tokens['--km-ease-curtain']).toBe('cubic-bezier(0.76, 0, 0.18, 1)');
    expect(tokens['--km-dur-curtain']).toBe('1100ms');
  });

  it('keeps every value it had before story 1.6', () => {
    expect(ms).toMatchObject({
      press: 160, hover: 150, tooltip: 150, popover: 180, swap: 200, enter: 240,
      modal: 240, sheet: 400, toast: 400, exit: 150, page: 220, stagger: 45,
    });
    expect(ease).toMatchObject({ out: [0.23, 1, 0.32, 1], inOut: [0.77, 0, 0.175, 1], drawer: [0.32, 0.72, 0, 1] });
    expect(easeCss).toMatchObject({
      out: 'cubic-bezier(0.23, 1, 0.32, 1)',
      inOut: 'cubic-bezier(0.77, 0, 0.175, 1)',
      drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',
      hover: 'ease',
    });
  });

  it('one reduced-motion rule stills every loop that reads the loop tokens', () => {
    const loops = [...css.matchAll(/\.(km-loop-[\w-]+)[^{]*{[^}]*var\(--km-(?:dur-ring-turn|marquee-speed|dur-sheen|dur-cloud)\)/g)].map((m) => m[1]);
    expect(new Set(loops)).toEqual(new Set(['km-loop-ring', 'km-loop-marquee', 'km-loop-sheen', 'km-loop-cloud']));
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\)\s*{\s*\/\* Loops[\s\S]*?\n}/)[0];
    for (const loop of loops) expect(reduced).toContain(`.${loop}`);
  });
});
