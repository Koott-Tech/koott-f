/**
 * Story 1.6: the 12 Dec colours in src/styles/tokens.css. New primitives at the
 * Figma values, nothing existing renamed or re-valued, new roles at :root, and
 * the opt-in scope [data-k-skin="dec12"] that gives the 12 Dec roles their values.
 */
import fs from 'node:fs';
import path from 'node:path';
import { DEC12_PRIMITIVES, DEC12_ROLES, DEC12_SCOPED } from '@/app/kit/Dec12Kit';

const css = fs.readFileSync(path.join(process.cwd(), 'src/styles/tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (re) => Object.fromEntries([...css.match(re)[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, n, v]) => [n, v.trim()]));
const theme = block(/@theme static\s*{([\s\S]*?)\n}/);
const scope = block(/\[data-k-skin="dec12"\]\s*{([\s\S]*?)\n}/);

describe('tokens.css: the 12 Dec colours', () => {
  it('holds a primitive for every 12 Dec value', () => {
    expect(theme).toMatchObject({
      '--k-lime-50': '#F2FFE3',
      '--k-lime-400': '#B4E655',
      '--k-lime-500': '#96CA2C',
      '--k-lime-600': '#76A405',
      '--k-lime-olive': '#5E8300',
      '--k-violet-100': '#E9E9FF',
      '--k-violet-ink': '#5937BC',
      '--k-forest': '#032B22',
      '--k-warm-surface': '#F8F7F1',
      '--k-warm-neutral-100': '#F4F2EC',
      '--k-cream-50': '#FFFBF0',
      '--k-green-ink': '#006D45',
      '--k-red-ink': '#A71726',
      '--k-black-60': '#00000099',
      '--k-amber-600-figma': '#C18500',
      '--k-blur-glass-hero': '7.45px',
    });
  });

  it('keeps the primitives and roles that were there before', () => {
    expect(theme).toMatchObject({
      '--k-amber-600': '#A77600',
      '--k-lime-200': '#DDF89A',
      '--k-lime-300': '#D1F46E',
      '--k-veil': '#0D140FB3',
      '--color-k-text-on-brand': 'var(--k-neutral-0)',
      '--color-k-action-primary-top': 'var(--k-green-500)',
      '--color-k-action-primary-bottom': 'var(--k-green-600)',
      '--color-k-text-accent': 'var(--k-peach-700)',
      '--color-k-text-brand': 'var(--k-green-700)',
      '--color-k-text-error': 'var(--k-red-700)',
      '--color-k-surface-page': 'var(--k-neutral-25)',
      '--color-k-veil': 'var(--k-veil)',
    });
  });

  it('adds the new roles at :root, read from the primitives', () => {
    expect(theme).toMatchObject({
      '--color-k-surface-warm': 'var(--k-warm-surface)',
      '--color-k-surface-warm-neutral': 'var(--k-warm-neutral-100)',
      '--color-k-surface-avatar': 'var(--k-neutral-50)',
      '--color-k-surface-lime-soft': 'var(--k-lime-50)',
      '--color-k-surface-violet-soft': 'var(--k-violet-100)',
      '--color-k-ring-start': 'var(--k-lime-400)',
      '--color-k-ring-end': 'var(--k-lime-olive)',
      '--color-k-glass-hero': 'var(--k-white-20)',
    });
    for (const name of DEC12_ROLES) expect(scope[name]).toBeUndefined();
  });

  it('the dec12 scope gives the 12 Dec roles their values', () => {
    expect(scope).toEqual({
      '--color-k-surface-page': 'var(--k-neutral-0)',
      '--color-k-action-primary-top': 'var(--k-lime-200)',
      '--color-k-action-primary-bottom': 'var(--k-lime-300)',
      '--color-k-action-primary-hover-top': 'var(--k-lime-200)',
      '--color-k-action-primary-hover-bottom': 'var(--k-lime-300)',
      '--color-k-action-primary-pressed': 'var(--k-lime-300)',
      '--color-k-text-on-brand': 'var(--k-forest)',
      '--color-k-icon-on-brand': 'var(--k-forest)',
      '--color-k-text-accent': 'var(--k-violet-ink)',
      '--color-k-text-brand': 'var(--k-lime-olive)',
      '--color-k-border-brand': 'var(--k-lime-500)',
      '--color-k-focus-ring': 'var(--k-lime-300)',
      '--color-k-status-success-text': 'var(--k-green-ink)',
      '--color-k-text-error': 'var(--k-red-ink)',
      '--color-k-veil': 'var(--k-black-60)',
      '--k-gradient-action': theme['--k-gradient-action'],
      '--k-gradient-action-hover': theme['--k-gradient-action-hover'],
      // Pressed keeps the lime gradient: Figma draws no pressed colour.
      '--k-gradient-action-pressed': theme['--k-gradient-action'],
    });
  });

  it('declares again in the scope every gradient that reads a role the scope changes', () => {
    const changed = Object.keys(scope).filter((n) => n.startsWith('--color-k-'));
    const gradients = Object.entries(theme).filter(([n, v]) => n.startsWith('--k-gradient-') && changed.some((c) => v.includes(`var(${c})`)));
    for (const [name] of gradients) expect(scope[name]).toBeDefined();
  });

  it('the kit shows every token the story adds, and only declared ones', () => {
    for (const name of [...DEC12_PRIMITIVES, ...DEC12_ROLES]) expect([name, theme[name]]).not.toEqual([name, undefined]);
    for (const name of DEC12_SCOPED) expect([name, scope[name]]).not.toEqual([name, undefined]);
    const added = ['--k-lime-50', '--k-lime-400', '--k-lime-500', '--k-lime-600', '--k-lime-olive', '--k-violet-100', '--k-violet-ink',
      '--k-forest', '--k-warm-surface', '--k-warm-neutral-100', '--k-cream-50', '--k-green-ink', '--k-red-ink', '--k-amber-600-figma', '--k-black-60'];
    expect(new Set(DEC12_PRIMITIVES)).toEqual(new Set(added));
  });
});
