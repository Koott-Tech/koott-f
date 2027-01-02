'use client';

import clsx from 'clsx';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import AuthModal from '@/components/features/login/AuthModal';
import { TopBar } from '@/components/composites/TopBar';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { staffDestination } from '@/lib/staffRoles';
import { SiteMenu } from '../SiteMenu';
import { useFrameSession } from '../useFrameSession';
import styles from './SiteHeader.module.css';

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

/**
 * The site header: the homepage's navbar (composites/TopBar) fixed at the top of
 * a page, with the menu and the login popup it opens. Like the homepage's, it is
 * white and stays in place while the page scrolls.
 *
 * Log in opens the login popup (AuthModal) in place; `?login=1[&next=…]` opens
 * it too. Signed in (only after hydration, AD-5) the button reads "My sessions",
 * for staff "Dashboard". Logging out is in the menu and on the account page.
 *
 *   <SiteHeader />                          fixed to the top (pages keep room for it)
 *   <SiteHeader position="static" preview={{ kind: 'client', name: 'Asha Menon' }} />   the kit page
 *
 * Props: `position` ('fixed' | 'static': static stays in the flow), `preview` (a
 * frame session for the kit page; it also turns off `?login=1` handling),
 * `className`.
 */
export function SiteHeader({ position = 'fixed', preview, className }) {
  const pathname = usePathname();
  const session = useFrameSession(preview);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const fixed = position === 'fixed';
  const openLogin = useCallback(() => setLoginOpen(true), []);
  useLoginLink(fixed && !preview, openLogin);

  return (
    <>
      <header
        className={clsx(styles.header, fixed ? styles.fixed : styles.static, className)}
        data-site-header="solid"
        data-signed-in={session.kind === 'signed-out' ? undefined : session.kind}
      >
        <TopBar
          onMenu={() => setMenuOpen(true)}
          menuOpen={menuOpen}
          onLogIn={openLogin}
          session={session}
          pathname={pathname}
        />
      </header>

      <SiteMenu isOpen={menuOpen} onOpenChange={setMenuOpen} onLogIn={openLogin} preview={preview} />
      {loginOpen ? <AuthModal open={loginOpen} onClose={() => setLoginOpen(false)} /> : null}
    </>
  );
}

export default SiteHeader;
