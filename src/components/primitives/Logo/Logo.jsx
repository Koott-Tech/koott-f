/**
 * Logo (Figma fidelity, 17 Dec): Koott's clover logo, the one place every page,
 * sheet and shell draws it from. Figma 12 Dec "Menu · B · Signed out" 10214:11878:
 * the clover mark (10214:11879) and the "koott" wordmark (10214:11885) side by
 * side; the light-on-dark wordmark is the dark hero's (9808:6626), white.
 *
 *   <Logo />                                   full, dark wordmark, Figma's menu size, "Koott"
 *   <Logo variant="light" size="footer" />     full, white wordmark (on forest or a photo)
 *   <Logo variant="footer" />                  Figma's footer logo (18 Dec, 10641:9986): the clover
 *                                              and the cream wordmark, 33.26 mark, 78.59 wordmark
 *   <Logo variant="mark" size={28} />          the clover alone, 28 px square
 *   <Logo label="" />                          decorative (inside a link that has its own name)
 *   <Logo loading="lazy" />                    below the fold (no preload; the footer)
 *
 * Sizes are the ones Figma draws per place (mark px; the wordmark keeps its own
 * 55.17 x 16.06 proportions and scales with the gap):
 *   menu    23.35 mark, 55.17 wordmark, 6.19 gap   menu header, login, booking
 *   bar     25.70 mark, 60.73 wordmark, 6.81 gap   Home's bar, the ad page, the site header
 *   hero    31.58 mark, 55.17 wordmark, 6.19 gap   the dark heroes, /lp's bar
 *   footer  33.26 mark, 78.59 wordmark, 8.82 gap   the footer's centred logo (18 Dec)
 * A number is the mark's size; the wordmark keeps menu's ratio to it.
 *
 * Plain <img>s sized inline (the site's unlayered `img { height: auto }`), so a
 * server component can draw it. The SVGs: public/design/logo/.
 */

import clsx from 'clsx';
import styles from './Logo.module.css';

export const LOGO_VARIANTS = ['full', 'mark', 'light', 'footer'];

/** Figma's base drawing (the menu's): mark, wordmark width and height, gap. */
const BASE = { mark: 23.346, wordW: 55.168, wordH: 16.064, gap: 6.189 };

/** Per place: the mark's size and the wordmark/gap scale. */
export const LOGO_SIZES = {
  menu: { mark: 23.346, scale: 1 },
  bar: { mark: 25.7, scale: 1.1008 },
  hero: { mark: 31.58, scale: 1 },
  footer: { mark: 33.255, scale: 33.255 / 23.346 },
};

export const LOGO_SRC = {
  mark: '/design/logo/clover.svg',
  wordmark: '/design/logo/wordmark.svg',
  wordmarkLight: '/design/logo/wordmark-light.svg',
  footer: '/design/logo/wordmark-cream.svg', // the footer's wordmark on forest (18 Dec)
};

const round = (n) => Math.round(n * 100) / 100;
const round3 = (n) => Math.round(n * 1000) / 1000;

/** The drawn sizes for a `size` (a LOGO_SIZES name or the mark's px). */
export function logoGeometry(size = 'menu') {
  const s = typeof size === 'number' && size > 0
    ? { mark: size, scale: size / BASE.mark }
    : LOGO_SIZES[size] || LOGO_SIZES.menu;
  return {
    mark: round(s.mark),
    wordW: round(BASE.wordW * s.scale),
    wordH: round(BASE.wordH * s.scale),
    gap: round3(BASE.gap * s.scale),
  };
}

export function Logo({ variant = 'full', size = 'menu', label = 'Koott', loading, className, style }) {
  const g = logoGeometry(variant === 'footer' ? 'footer' : size);
  const named = Boolean(label);
  const a11y = named ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  const mark = (
    <img src={LOGO_SRC.mark} alt="" loading={loading} width={Math.round(g.mark)} height={Math.round(g.mark)} style={{ width: g.mark, height: g.mark }} />
  );
  if (variant === 'mark') {
    return <span className={clsx(styles.logo, className)} style={style} data-logo="mark" {...a11y}>{mark}</span>;
  }
  const word = { light: LOGO_SRC.wordmarkLight, footer: LOGO_SRC.footer }[variant] || LOGO_SRC.wordmark;
  return (
    <span
      className={clsx(styles.logo, className)}
      style={{ gap: `${g.gap}px`, ...style }}
      data-logo={variant === 'light' || variant === 'footer' ? variant : 'full'}
      {...a11y}
    >
      {mark}
      <img src={word} alt="" loading={loading} width={Math.round(g.wordW)} height={Math.round(g.wordH)} style={{ width: g.wordW, height: g.wordH }} />
    </span>
  );
}

export default Logo;
