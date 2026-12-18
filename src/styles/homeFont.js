/**
 * Home's own faces, self-hosted by next/font like the site fonts
 * (styles/fonts.js). Their own file, imported by Home only, so no other page
 * loads or preloads them. Home puts each `.variable` on its root.
 *
 *   --font-homemade-apple          the About card's "Team Koott" caption (D2.4,
 *                                  Figma 10685:9670)
 *   --font-barlow-semi-condensed   the trust badges' numbers under the hero
 *                                  (D2.5, Figma 10699:14615: "1M+", "46k+")
 *
 * The offline test build answers their URLs in e2e/support/mock/next-font-google-mock.cjs.
 */
import { Barlow_Semi_Condensed as BarlowSemiCondensed, Homemade_Apple as HomemadeApple } from 'next/font/google';

export const homemadeApple = HomemadeApple({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-homemade-apple',
});

export const barlowSemiCondensed = BarlowSemiCondensed({
  weight: '600',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-barlow-semi-condensed',
});

/** Both variables, for Home's root. */
export const homeFontVariables = [homemadeApple, barlowSemiCondensed].map((f) => f.variable).join(' ');
