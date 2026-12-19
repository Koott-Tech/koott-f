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
 *   <Logo size="bar" hat />                    with the Christmas hat on the clover (D11.2): drawn
 *                                              always, shown only from html[data-k-hero="christmas"]
 *                                              (lib/heroSeason, set by useHeroTheme), so the server's
 *                                              HTML never depends on the date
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

/**
 * The Christmas hat (D11.2; not in Figma): soft red with a white trim and
 * pompom, tilted onto the clover's top left; the tip sways slowly (CSS).
 */
export function ChristmasHat() {
  return (
    <svg className={styles.hat} viewBox="0 0 24 20" aria-hidden="true" data-logo-hat="">
      <g className={styles.hatTip}>
        <path d="M3.2 15.2C4.6 8.6 8.6 3.2 14.6 2.1c3-.55 5.6.7 6.4 3.6-1.6-.9-3.6-.8-5.1.6-2 1.9-3 5.2-2.7 8.9Z" className={styles.hatRed} />
        <path d="M13.2 15.2c-.3-3.7.7-7 2.7-8.9 1.5-1.4 3.5-1.5 5.1-.6l-.3.9c-1.3-.5-2.8-.3-3.9.8-1.7 1.7-2.5 4.6-2.3 7.8Z" className={styles.hatShade} />
        <circle cx="21" cy="6.3" r="2.35" className={styles.hatTrim} />
      </g>
      <rect x="1.4" y="13.4" width="14.2" height="4.4" rx="2.2" className={styles.hatTrim} />
      <rect x="1.4" y="16.2" width="14.2" height="1.6" rx=".8" className={styles.hatFold} />
    </svg>
  );
}

export function Logo({ variant = 'full', size = 'menu', label = 'Koott', loading, hat = false, className, style }) {
  const g = logoGeometry(variant === 'footer' ? 'footer' : size);
  const named = Boolean(label);
  const a11y = named ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  const img = (
    <img src={LOGO_SRC.mark} alt="" loading={loading} width={Math.round(g.mark)} height={Math.round(g.mark)} style={{ width: g.mark, height: g.mark }} />
  );
  const mark = hat
    ? <span className={styles.markWrap} style={{ '--logo-mark': `${g.mark}px` }}>{img}<ChristmasHat /></span>
    : img;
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
