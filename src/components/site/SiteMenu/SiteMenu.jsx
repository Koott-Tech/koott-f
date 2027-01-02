'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useState } from 'react';
import AuthModal from '@/components/features/login/AuthModal';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { Sheet } from '@/components/primitives/Sheet';
import { BOOK_A_SESSION, CHAT_WITH_US, CLIENT_LINKS, DASHBOARD, LISTING, LOG_IN, LOG_OUT, menuItems } from '../links';
import { useFrameLogout, useFrameSession } from '../useFrameSession';
import { trackWhatsApp } from '../WhatsAppButton/WhatsAppButton';
import { WhatsAppGlyph, whatsappChatUrl } from '../whatsapp';
import styles from './SiteMenu.module.css';
import { Logo } from '@/components/primitives/Logo';

/** The logo row: the clover logo at Figma's menu size (10214:11878), linking home. */
function HomeLink({ onNavigate }) {
  return (
    <Link href="/" className={styles.logo} aria-label="Koott home" onClick={onNavigate}>
      <Logo size="menu" label="" />
    </Link>
  );
}

/**
 * The site menu (story 2.1, requirement 3; EXPERIENCE › Site chrome): a
 * full-screen sheet from the left with Menu2's motion, on the `Sheet`
 * primitive (`variant="menu"`), so focus is trapped, Esc and "Close menu"
 * close it, focus goes back to the button that opened it, and the page behind
 * does not scroll. Following any link closes it.
 *
 * Items: the navbar's own four groups (links.js NAV_GROUPS: Experts, Services,
 * Conditions, About us; 2 January 2027). Each has a chevron, ⌄ while closed and ⌃
 * while open, starts closed and opens by height on the motion tokens. Then Book a
 * session (the phone bar has no room for it) and, signed out: Log in and
 * Chat with us; a signed-in client: My sessions, Account, Log out; staff:
 * Dashboard and Log out. Signed-in rows render only after hydration (AD-5).
 *
 *   <SiteMenu isOpen={open} onOpenChange={setOpen} />
 *   <SiteMenu isOpen={open} onOpenChange={setOpen} onLogIn={openOwnLogin} />   a page with its own login sheet (Home)
 *
 * Without `onLogIn`, Log in opens the login popup (AuthModal) itself.
 * `preview` draws a session on the kit page (see useFrameSession).
 */
export function SiteMenu({ isOpen, onOpenChange, onLogIn, preview }) {
  const session = useFrameSession(preview);
  const logOut = useFrameLogout(preview);
  const [openGroups, setOpenGroups] = useState(() => new Set());
  const toggleGroup = (label) => setOpenGroups((prev) => {
    const next = new Set(prev);
    if (next.has(label)) next.delete(label);
    else next.add(label);
    return next;
  });
  const [ownLogin, setOwnLogin] = useState(false);
  const close = () => onOpenChange?.(false);

  const logIn = () => {
    close();
    if (onLogIn) onLogIn();
    else setOwnLogin(true);
  };

  return (
    <>
      <Sheet
        variant="menu"
        title="Menu"
        hideTitle
        closeLabel="Close menu"
        headStart={<HomeLink onNavigate={close} />}
        isOpen={Boolean(isOpen)}
        onOpenChange={onOpenChange}
        bodyClassName={styles.body}
      >
        <nav aria-label="Menu" className={styles.nav}>
          <ul className={styles.list}>
            {menuItems().map((item, i) => {
              const open = openGroups.has(item.label);
              return (
                <li key={item.label} className={styles.item} style={{ '--i': i }}>
                  {item.children ? (
                    <>
                      <button
                        type="button"
                        className={styles.row}
                        aria-expanded={open}
                        onClick={() => toggleGroup(item.label)}
                      >
                        <span className={styles.rowLabel}>{item.label}</span>
                        <Icon name="chevron-down" size={20} tone="current" className={clsx(styles.chevron, open && styles.chevronOpen)} />
                      </button>
                      <div className={styles.subwrap} data-open={open || undefined} inert={!open}>
                        <ul className={styles.sub}>
                          {item.children.map((c) => (
                            <li key={c.label}>
                              <Link href={c.href} className={styles.subLink} onClick={close}>{c.label}</Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </>
                  ) : (
                    <Link href={item.href} className={styles.row} onClick={close}>
                      <span className={styles.rowLabel}>{item.label}</span>
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.foot} data-menu-foot={session.kind}>
          {session.kind === 'staff' ? null : <Button size="lg" fullWidth href={LISTING} onPress={close}>{BOOK_A_SESSION}</Button>}
          {session.kind === 'signed-out' ? (
            <>
              <Button kind="secondary" size="lg" fullWidth onPress={logIn}>{LOG_IN}</Button>
              <a
                href={whatsappChatUrl()}
                className={styles.chat}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackWhatsApp}
              >
                <WhatsAppGlyph size={20} />
                {CHAT_WITH_US}
              </a>
            </>
          ) : (
            <ul className={styles.account}>
              {(session.kind === 'staff' ? [{ label: DASHBOARD, href: session.dashboard }] : CLIENT_LINKS).map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className={styles.accountLink} onClick={close}>{l.label}</Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className={styles.accountLink}
                  onClick={() => { close(); logOut(); }}
                >
                  {LOG_OUT}
                </button>
              </li>
            </ul>
          )}
        </div>
      </Sheet>
      {ownLogin ? <AuthModal open={ownLogin} onClose={() => setOwnLogin(false)} /> : null}
    </>
  );
}

export default SiteMenu;
