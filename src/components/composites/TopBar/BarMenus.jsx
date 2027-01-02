'use client';

/**
 * BarMenus: the laptop navbar's drop-downs (links.js NAV_GROUPS). A mouse opens
 * one by pointing at it; a click, tap, Enter or Space opens and closes it. One is
 * open at a time. It closes when the pointer or the keyboard leaves it, on Esc
 * (focus goes back to its button), on a press outside, when a link is followed
 * and when the page scrolls (Home's bar slides away then).
 *
 * The links are in the page's HTML while closed, so search engines follow them;
 * closed panels are `visibility: hidden`, out of reach of Tab and screen readers.
 */

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/primitives/Icon';
import { isCurrent, menuItems } from '@/components/site/links';
import styles from './TopBar.module.css';

/** Long enough to cross a corner on the way to the panel. */
const LEAVE_MS = 140;

export function BarMenus({ pathname }) {
  const id = useId();
  const nav = useRef(null);
  const leaving = useRef(null);
  // What opened it: a click on a menu the pointer has just opened keeps it open.
  const [open, setOpen] = useState(null); // { label, by: 'pointer' | 'press' }

  const stay = () => clearTimeout(leaving.current);
  const close = () => { stay(); setOpen(null); };

  useEffect(() => () => clearTimeout(leaving.current), []);

  const isOpen = open !== null;
  useEffect(() => {
    if (!isOpen) return undefined;
    const shut = () => { clearTimeout(leaving.current); setOpen(null); };
    const onDown = (e) => { if (!nav.current?.contains(e.target)) shut(); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const button = nav.current?.querySelector('button[aria-expanded="true"]');
      if (button?.parentElement.contains(document.activeElement)) button.focus();
      shut();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', shut, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', shut);
    };
  }, [isOpen]);

  return (
    <nav ref={nav} className={styles.nav} aria-label="Main">
      {menuItems().map((group, i) => {
        const shown = open?.label === group.label;
        const panel = `${id}-${i}`;
        return (
          <div
            key={group.label}
            className={styles.group}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse' && shown) stay(); }}
            onPointerLeave={(e) => {
              if (e.pointerType !== 'mouse') return;
              stay();
              leaving.current = setTimeout(() => setOpen(null), LEAVE_MS);
            }}
            onBlur={(e) => {
              // Focus went to something else on the page (not merely away from the window).
              if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen((o) => (o?.label === group.label ? null : o));
            }}
          >
            <button
              type="button"
              className={styles.trigger}
              aria-expanded={shown}
              aria-controls={panel}
              // Only the name opens it: a panel fading out under a resting mouse must not open again.
              onPointerEnter={(e) => {
                if (e.pointerType !== 'mouse') return;
                stay();
                if (!shown) setOpen({ label: group.label, by: 'pointer' });
              }}
              onClick={() => {
                stay();
                setOpen(shown && open.by === 'press' ? null : { label: group.label, by: 'press' });
              }}
            >
              {group.label}
              <Icon name="chevron-down" size={16} tone="current" className={clsx(styles.chevron, shown && styles.chevronOpen)} />
            </button>
            <div id={panel} className={styles.drop} data-open={shown || undefined}>
              <ul className={styles.panel} data-lenis-prevent="">
                {group.children.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} onClick={close} aria-current={isCurrent(l.href, pathname) ? 'page' : undefined}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export default BarMenus;
