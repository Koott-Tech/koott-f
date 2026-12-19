'use client';

/**
 * TopBar (composites, story 4.1; Home's own bar since story 3.15, moved here
 * unchanged): the Koott 2.0 top bar of the pages that draw their own
 * (`PageShell header="none"`): Home and the therapist listing. Figma header
 * 10218:14068 (in 7858:80302): menu · centred logo · Log In.
 *
 *   <TopBar onMenu={…} onLogIn={…} signedInClient={false} />
 *
 * On a laptop (1100 and up) the menu button goes, the logo moves left and the
 * menu's main links sit in the middle (`links`). The bar is 72 tall with 16 at
 * the sides; a page sets its own height and gutters with `className` (Home's
 * hero bar is 90). Colours are roles; inside data-k-skin="dec12" they take the
 * 12 Dec values.
 *
 * Props: `onMenu()`, `onLogIn()`, `signedInClient` (the button reads "My
 * sessions"), `links` ({ href, label, route? }[]; Home's: the desktop Figma's
 * Therapists · Services · Conditions · Resources · About us, D10.3),
 * `action` ({ label, onClick }: a lime pill after Log In, laptop only; Home's
 * "Book a session", Figma 10759:5630), `className`.
 * The logo wears the Christmas hat in season (D11.2, Logo `hat`).
 */

import Link from 'next/link';
import clsx from 'clsx';
import { Logo } from '@/components/primitives/Logo';
import { useHeroTheme } from '@/lib/useHeroTheme';
import styles from './TopBar.module.css';

/** Home's laptop links (D10.3; the desktop Figma's nav 10759:5621). */
export const HOME_BAR_LINKS = [
  { href: '/book-malayali-psychologists', label: 'Therapists', route: true },
  { href: '/services', label: 'Services', route: true },
  { href: '/counselling', label: 'Conditions', route: true },
  { href: '/content-library', label: 'Resources', route: true },
  { href: '/about-us', label: 'About us', route: true },
];

export function TopBar({ onMenu, onLogIn, signedInClient = false, links = HOME_BAR_LINKS, action = null, className }) {
  // The logo's Christmas hat shows in season (D11.2; CSS reads the mark on <html>).
  useHeroTheme();
  return (
    <div className={clsx(styles.bar, className)} data-top-bar="">
      <button type="button" className={styles.burger} onClick={onMenu} aria-label="Menu">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5h18M3 15.5h18" /></svg>
      </button>
      <Link href="/" className={styles.logo} aria-label="Koott home">
        <Logo size="bar" label="" hat />
      </Link>
      {/* The Figma is phone-only: on a laptop the menu's main links sit in the bar. */}
      <nav className={styles.nav} aria-label="Main">
        {links.map((l) => (l.route
          ? <Link key={l.href} href={l.href}>{l.label}</Link>
          : <a key={l.href} href={l.href}>{l.label}</a>))}
      </nav>
      {/* Figma writes "Log In"; the name stays "Log in" (the login journeys' and
          the site header's), which a screen reader says the same way. */}
      <button type="button" className={styles.login} onClick={onLogIn} aria-label={signedInClient ? undefined : 'Log in'}>
        {signedInClient ? 'My sessions' : 'Log In'}
      </button>
      {action ? (
        <button type="button" className={styles.action} onClick={action.onClick}>{action.label}</button>
      ) : null}
    </div>
  );
}

export default TopBar;
