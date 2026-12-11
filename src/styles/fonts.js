/**
 * The site's web fonts, self-hosted by next/font (story 1.1). No page asks
 * fonts.googleapis.com for these at run time: next/font fetches them at build
 * time and serves them from /_next/static/media.
 *
 * Each font sets a CSS variable on <html> (app/layout.js puts the four
 * `.variable` classes there) and keeps its real family name, so CSS that names
 * the face directly ('Figtree', 'Inter', 'Poppins') keeps working:
 *   --font-figtree               Figtree, the Design 2.0 type (DESIGN.md) — read
 *                                through --font-k-sans in styles/tokens.css
 *   --font-noto-sans-malayalam   Malayalam text — read through --font-k-malayalam
 *   --font-inter, --font-poppins the old site's body and heading faces, used only
 *                                by the legacy layer (styles/legacy.css) and the
 *                                old chrome
 *
 * Weights are the ones the old <link> tags asked for, so nothing renders
 * differently. Only Figtree is preloaded (it is the reference pages' type); the
 * others load when a page uses them.
 *
 * The offline test build answers next/font from @fontsource: every URL these
 * calls build must be listed in e2e/support/mock/next-font-google-mock.cjs.
 */
import { Figtree, Inter, Noto_Sans_Malayalam as NotoSansMalayalam, Poppins } from 'next/font/google';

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

export const inter = Inter({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
  preload: false,
});

export const poppins = Poppins({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-poppins',
  preload: false,
});

/** The classes for <html>: each defines its font's CSS variable. */
export const fontVariables = [figtree, notoSansMalayalam, inter, poppins].map((f) => f.variable).join(' ');
