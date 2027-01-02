'use client';

/**
 * TopBar (composites): the site's one navbar, the homepage's (user, 2 January
 * 2027: every page has the same one). Its links, sizes and gutters are fixed
 * here, so no page can draw a different one.
 *
 * Phones and tablets: menu · centred logo · Log In, 66 tall (Figma 10639:9607).
 * A laptop (1100 and up): logo · Therapists, Services, Conditions, Resources,
 * About us · Log In · Book a session, 88 tall (Figma 10759:5621).
 * The height is --spacing-k-header-height (tokens.css); pages keep their room
 * and pin what sits under the bar with the same token.
 *
 * `SiteHeader` draws it fixed at the top with its menu and login; Home and the
 * therapist listing place it themselves, as their search pins over it.
 *
 * Props: `onMenu()`, `onLogIn()`, `session` (useFrameSession: a client's button
 * reads "My sessions", staff's "Dashboard"), `onBook` (Home: scrolls to its own
 * list; without it Book a session opens the therapist listing), `pathname`
 * (marks the current page's link for screen readers), `menuOpen`, `className`
 * (placing only).
 */

import Link from 'next/link';
import clsx from 'clsx';
import { Logo } from '@/components/primitives/Logo';
import styles from './TopBar.module.css';

const LISTING = '/book-malayali-psychologists';

/** The laptop links (D10.3; the desktop Figma's nav 10759:5621). */
export const BAR_LINKS = [
  { href: LISTING, label: 'Therapists' },
  { href: '/services', label: 'Services' },
  { href: '/counselling', label: 'Conditions' },
  { href: '/content-library', label: 'Resources' },
  { href: '/about-us', label: 'About us' },
];

/** The signed-in button: a client's sessions, a staff member's portal; null signed out. */
function ownPage(session) {
  if (session?.kind === 'client') return { href: '/profile/sessions', label: 'My sessions' };
  if (session?.kind === 'staff') return { href: session.dashboard, label: 'Dashboard' };
  return null;
}

const isHere = (href, pathname) => Boolean(pathname) && (pathname === href || pathname.startsWith(`${href}/`));

export function TopBar({ onMenu, onLogIn, session, onBook, pathname, menuOpen, className }) {
  const own = ownPage(session);
  return (
    <div className={clsx(styles.bar, className)} data-top-bar="">
      <button type="button" className={styles.burger} onClick={onMenu} aria-label="Menu" aria-expanded={menuOpen}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8.5h18M3 15.5h18" /></svg>
      </button>
      <Link href="/" className={styles.logo} aria-label="Koott home">
        <Logo size="bar" label="" />
      </Link>
      <nav className={styles.nav} aria-label="Main">
        {BAR_LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={isHere(l.href, pathname) ? 'page' : undefined}>{l.label}</Link>
        ))}
      </nav>
      {/* Figma writes "Log In"; the name stays "Log in", which a screen reader says the same way. */}
      {own
        ? <Link href={own.href} className={styles.login}>{own.label}</Link>
        : <button type="button" className={styles.login} onClick={onLogIn} aria-label="Log in">Log In</button>}
      {onBook
        ? <button type="button" className={styles.action} onClick={onBook}>Book a session</button>
        : <Link href={LISTING} className={styles.action}>Book a session</Link>}
    </div>
  );
}

export default TopBar;
