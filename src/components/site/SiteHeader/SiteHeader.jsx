'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';
import AuthModal from '@/components/features/login/AuthModal';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { staffDestination } from '@/lib/staffRoles';
import { CLIENT_LINKS, DASHBOARD, HEADER_LINKS, LOG_IN, LOG_OUT, isCurrent } from '../links';
import { SiteMenu } from '../SiteMenu';
import { useFrameLogout, useFrameSession } from '../useFrameSession';
import styles from './SiteHeader.module.css';
import { Logo } from '@/components/primitives/Logo';
import { useHeroTheme } from '@/lib/useHeroTheme';

export const HEADER_VARIANTS = ['solid', 'transparent'];


/**
 * On <html> while the fixed header is slid away (D7a, MO2 gap 7): what is pinned
 * under it (the profile's bar and tabs) slides up with it, in its own CSS.
 */
export const HEADER_HIDDEN_ATTR = 'data-k-header-hidden';

/** Always shown this near the top; moves under this many px are jitter (KoottHeader's values). */
const TOP_SAFE = 90;
const NUDGE = 6;

/**
 * Hides while the page scrolls down and comes back on scroll up (KoottHeader's
 * behaviour). Never while `held` (a menu or the login popup is open).
 */
function useHideOnScroll(enabled, held) {
  const [hidden, setHidden] = useState(false);
  const active = enabled && !held;
  useEffect(() => {
    if (!active) return undefined;
    let last = window.scrollY;
    let frame = 0;
    const read = () => {
      frame = 0;
      const y = window.scrollY;
      const moved = y - last;
      if (Math.abs(moved) > NUDGE) {
        setHidden(y > TOP_SAFE && moved > 0);
        last = y;
      } else if (y <= TOP_SAFE) {
        setHidden(false);
      }
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, [active]);
  return active && hidden;
}

/**
 * `/<page>?login=1[&next=…]` opens the login popup in place and keeps `next`
 * for after the sign-in, as KoottHeader does; the address bar goes back to the
 * plain page. Someone already signed in goes on: staff to their portal, once
 * koott-b has confirmed the kept profile (story 10.3).
 */
function useLoginLink(enabled, openLogin) {
  const auth = useOptionalAuth();
  const authLoading = auth?.isLoading;
  const isConfirming = auth?.isConfirming;
  const user = auth?.user;
  useEffect(() => {
    if (!enabled || !auth || authLoading || isConfirming) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('login') !== '1') return;
    try {
      const next = params.get('next');
      if (next) sessionStorage.setItem('koott_signin_next', next);
      else sessionStorage.removeItem('koott_signin_next');
    } catch (_) { /* storage blocked */ }
    params.delete('login');
    params.delete('next');
    const rest = params.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`);
    if (user) {
      const dest = staffDestination(user.role);
      if (dest) window.location.replace(dest);
      return;
    }
    openLogin();
  }, [enabled, auth, authLoading, isConfirming, user, openLogin]);
}

/** The signed-in avatar and its account menu (one menu at every width). */
function AccountMenu({ session, onOpenChange, onLogOut }) {
  const router = useRouter();
  const links = session.kind === 'staff' ? [{ label: DASHBOARD, href: session.dashboard }] : CLIENT_LINKS;
  return (
    <MenuTrigger onOpenChange={onOpenChange}>
      <AriaButton className={styles.avatarButton}>
        <Avatar name={session.name} size={32} decorative />
        {/* The name as text, not aria-label: the initials it shows are decoration. */}
        <span className={styles.visuallyHidden}>Account menu</span>
      </AriaButton>
      <Popover placement="bottom end" offset={8} className={styles.popover}>
        <Menu
          aria-label="Account"
          className={styles.menu}
          onAction={(key) => {
            if (key === 'logout') onLogOut();
            else router.push(String(key));
          }}
        >
          {links.map((l) => (
            <MenuItem key={l.href} id={l.href} textValue={l.label} className={styles.menuItem}>{l.label}</MenuItem>
          ))}
          <MenuItem id="logout" textValue={LOG_OUT} className={styles.menuItem}>{LOG_OUT}</MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/**
 * The site header (story 2.1, requirements 1 and 2; EXPERIENCE › Site chrome;
 * DESIGN › site-header). 64 tall.
 *
 * Phone: the menu button ("Menu") on the left, the logo ("Koott home") in the
 * centre, Log in on the right. From 1024: the logo, then Find a therapist,
 * How it works, Blog and About Koott, then Log in. The current page's link is
 * `text-primary` with `aria-current="page"`.
 *
 * Log in opens the login popup (AuthModal) in place; `?login=1[&next=…]` opens
 * it too. Signed in (only after hydration, AD-5): a client sees the avatar,
 * with "My sessions" beside it from 1024; staff see "Dashboard". The avatar
 * opens the account menu (My sessions, Account, Log out; staff: Dashboard,
 * Log out). The account slot keeps its width, so the swap moves nothing.
 *
 * It hides while the page scrolls down and comes back on scroll up, never
 * while the menu, the account menu or the login popup is open. Hiding slides it
 * fully up (translateY(-100%)) and marks <html> with data-k-header-hidden, so a
 * bar pinned under it can slide up with it (D7a).
 *
 *   <SiteHeader />                          solid, fixed to the top (pages keep room for it, as today)
 *   <SiteHeader variant="transparent" />    over a dark hero
 *   <SiteHeader position="static" preview={{ kind: 'client', name: 'Asha Menon' }} />   the kit page
 *
 * Props: `variant` ('solid' | 'transparent'), `position` ('fixed' | 'static':
 * static stays in the flow and never hides), `preview` (a frame session for the
 * kit page; it also turns off `?login=1` handling), `className`.
 */
export function SiteHeader({ variant = 'solid', position = 'fixed', preview, className }) {
  const pathname = usePathname();
  const session = useFrameSession(preview);
  const logOut = useFrameLogout(preview);
  // The logo's Christmas hat shows in season (D11.2; CSS reads the mark on <html>).
  useHeroTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const transparent = variant === 'transparent';
  const fixed = position === 'fixed';

  const hidden = useHideOnScroll(fixed, menuOpen || accountOpen || loginOpen);
  useEffect(() => {
    if (!fixed) return undefined;
    const root = document.documentElement;
    root.toggleAttribute(HEADER_HIDDEN_ATTR, hidden);
    return () => root.removeAttribute(HEADER_HIDDEN_ATTR);
  }, [fixed, hidden]);
  const openLogin = useCallback(() => setLoginOpen(true), []);
  useLoginLink(fixed && !preview, openLogin);

  const signedIn = session.kind !== 'signed-out';
  const sideLink = session.kind === 'client' ? CLIENT_LINKS[0] : session.kind === 'staff' ? { label: DASHBOARD, href: session.dashboard } : null;

  return (
    <>
      <header
        className={clsx(styles.header, styles[variant], fixed ? styles.fixed : styles.static, hidden && styles.hidden, className)}
        data-site-header={variant}
        data-signed-in={signedIn ? session.kind : undefined}
      >
        <div className={styles.inner}>
          <IconButton
            icon="menu-01"
            aria-label="Menu"
            tone={transparent ? 'glass' : 'quiet'}
            className={styles.menuButton}
            aria-expanded={menuOpen}
            onPress={() => setMenuOpen(true)}
          />

          <Link href="/" className={styles.logo} aria-label="Koott home">
            <Logo variant={transparent ? 'light' : 'full'} size="bar" label="" hat />
          </Link>

          <nav className={styles.nav} aria-label="Main">
            {HEADER_LINKS.map((l) => {
              const current = isCurrent(l.href, pathname);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={clsx(styles.link, current && styles.current)}
                  aria-current={current ? 'page' : undefined}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>

          <div className={styles.slot} data-account-slot="">
            {signedIn ? (
              <>
                <Link
                  href={sideLink.href}
                  className={clsx(styles.link, styles.sideLink, isCurrent(sideLink.href, pathname) && styles.current)}
                  aria-current={isCurrent(sideLink.href, pathname) ? 'page' : undefined}
                >
                  {sideLink.label}
                </Link>
                <AccountMenu session={session} onOpenChange={setAccountOpen} onLogOut={logOut} />
              </>
            ) : (
              <Button kind="secondary" size="sm" className={styles.login} onPress={openLogin}>{LOG_IN}</Button>
            )}
          </div>
        </div>
      </header>

      <SiteMenu isOpen={menuOpen} onOpenChange={setMenuOpen} onLogIn={openLogin} preview={preview} />
      {loginOpen ? <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} /> : null}
    </>
  );
}

export default SiteHeader;
