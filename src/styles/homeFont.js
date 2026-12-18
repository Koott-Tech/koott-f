/**
 * Home's hero script line (D2.1, Figma 10639:9591: "Find your calm" in Homemade
 * Apple), self-hosted by next/font like the site fonts (styles/fonts.js). Its
 * own file, imported by Home only, so no other page loads or preloads it.
 * Home puts `homemadeApple.variable` on its root; the hero reads
 * var(--font-homemade-apple).
 *
 * The offline test build answers its URL in e2e/support/mock/next-font-google-mock.cjs.
 */
import { Homemade_Apple as HomemadeApple } from 'next/font/google';

export const homemadeApple = HomemadeApple({
  weight: '400',
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-homemade-apple',
});
