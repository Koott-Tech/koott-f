/**
 * The site's web fonts, self-hosted by next/font (story 1.1). No page asks
 * fonts.googleapis.com for these at run time: next/font fetches them at build
 * time and serves them from /_next/static/media.
 *
 * Each font sets a CSS variable on <html> (app/layout.js puts the two
 * `.variable` classes there):
 *   --font-figtree               Figtree, the site's one family (DESIGN.md) — read
 *                                through --font-k-sans in styles/tokens.css
 *   --font-noto-sans-malayalam   Malayalam text — read through --font-k-malayalam
 *
 * The old site's two other faces went with the legacy layer (story 14.1, R14):
 * everything that named them reads --font-k-sans now. Only Figtree is preloaded.
 *
 * The offline test build answers next/font from @fontsource: every URL these
 * calls build must be listed in e2e/support/mock/next-font-google-mock.cjs.
 */
import { Figtree, Noto_Sans_Malayalam as NotoSansMalayalam } from 'next/font/google';

export const figtree = Figtree({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-figtree',
});

export const notoSansMalayalam = NotoSansMalayalam({
  subsets: ['malayalam'],
  display: 'swap',
  variable: '--font-noto-sans-malayalam',
  preload: false,
});

/** The classes for <html>: each defines its font's CSS variable. */
export const fontVariables = [figtree, notoSansMalayalam].map((f) => f.variable).join(' ');
