'use client';

/**
 * Account (/profile; Figma 10947:10595, its menu 10930:17098; 1 Jan 2027).
 *
 *   who you are    the initials, the name (the page's one h1), phone, since; the ⋮ menu:
 *                  Personal Details, Reschedule (to My sessions), Log out
 *   shortcuts      My sessions · Reports and prescription · Help and care team
 *   next session   one line, View goes to My sessions; Join while it can be joined
 *   at the foot    Self help and assessments
 *
 * The session pack, the note, Join and the change sheet live on My sessions now. Payments
 * is reached from Help (Payments and refunds), Packages from the pack's Book next, and
 * Receipts from a session's Invoice.
 *
 * Live: /clients/profile and /clients/sessions. A failed sessions read shows StateBlock's
 * error in the session's place (story 5.1); a failed profile read falls back to the
 * signed-in user's name.
 */

import { SizedIcon } from '@/components/composites/SessionCard';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { StateBlock } from '@/components/composites/StateBlock';
import { initialsOf } from '@/components/primitives/Avatar';
import { Icon } from '@/components/primitives/Icon';
import { Skeleton } from '@/components/primitives/Skeleton';
import { goBack } from '@/lib/clientJourney';
import { IST } from '@/lib/sessionClock';
import { NextSessionPill } from './NextSession';
import { Glass, HELP_HREF, Screen, screenStyles as screen } from './Screen';
import { DotsMenu } from './SessionMenu';
import { nextSessionOf, openPackOf } from './sessionData';
import { nameOf } from './shared';
import styles from './AccountScreen.module.css';

export { nextSessionOf, openPackOf };

/** An Indian mobile as the design prints it: "(+91) " then the ten digits as 5 and 5. Anything else as stored. */
export const prettyPhone = (p) => {
  const m = String(p || '').replace(/\s+/g, '').match(/^\+?(91)(\d{5})(\d{5})$/);
  return m ? `(+${m[1]}) ${m[2]} ${m[3]}` : p;
};

/** "Since Mar '25" from the account's creation. */
export const monthYear = (iso) => {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: IST }).format(d);
  const year = new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone: IST }).format(d).slice(-2);
  return `Since ${month} '${year}`;
};

/** "AN" for "Anu", "AM" for "Asha Menon": the account's circle always holds two letters. */
export const accountInitials = (name) => {
  const two = initialsOf(name);
  return two.length > 1 ? two : String(name || '').trim().slice(0, 2).toUpperCase();
};

const MENU_LABEL = 'Account options';
const MENU = [
  { id: 'details', label: 'Personal Details', icon: 'calendar-plus-01' },
  { id: 'reschedule', label: 'Reschedule', icon: 'clock-refresh' },
  { id: 'logout', label: 'Log out', icon: 'x-close', quiet: true },
];

const SHORTCUTS = [
  { href: '/profile/sessions', art: 'sessions', label: 'My sessions' },
  { href: '/profile/reports', art: 'reports', label: 'Reports and prescription' },
  { href: HELP_HREF, art: 'help', label: 'Help and care team' },
];

export default function Account() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    clientApi.getProfile().catch(() => null).then((p) => {
      if (live) setProfile(p?.data?.client || p?.data?.profile || p?.data || null);
    });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    clientApi.getSessions({ page: 1, limit: 50 }).then((s) => {
      if (!live) return;
      setSession(nextSessionOf(s?.data?.sessions || s?.data || [], Date.now()));
      setStatus('ready');
    }, () => { if (live) setStatus('error'); });
    return () => { live = false; };
  }, [attempt]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);

  const fullName = nameOf(profile) || nameOf(user) || user?.email || 'Your account';
  const phone = profile?.phone_number || profile?.phone || user?.phone_number || '';
  const since = monthYear(profile?.created_at || user?.created_at);

  const onMenu = (key) => {
    if (key === 'details') router.push('/profile/profile');
    else if (key === 'reschedule') router.push('/profile/sessions');
    else { logout?.(); router.push('/'); }
  };

  return (
    // Opened straight from a link there is no in-app page to go back to, so Home (story 3.12's rule).
    <Screen name="account" onBack={() => goBack(router, '/')} gap={16}>
      <div className={styles.grid}>
        <div className={styles.id}>
          <span className={styles.avatar} aria-hidden="true">{accountInitials(fullName)}</span>
          <div className={styles.idText}>
            <h1 className={styles.name}>{fullName}</h1>
            <div className={styles.meta}>
              {phone && <span className={styles.phone}>{prettyPhone(phone)}</span>}
              {phone && since && <span className={styles.dot} aria-hidden="true" />}
              {since && <span className={styles.since}>{since}</span>}
            </div>
          </div>
          <DotsMenu label={MENU_LABEL} items={MENU} onAction={onMenu} />
        </div>

        <nav className={styles.shortcuts} aria-label="Your account">
          {SHORTCUTS.map((s) => (
            <Link key={s.href} href={s.href} className={styles.shortcut}>
              <Glass name={s.art} size={36} />
              <span>{s.label}</span>
            </Link>
          ))}
        </nav>

        <div className={styles.next}>
          {status === 'loading' ? <Skeleton shape="block" className={styles.skeleton} />
            : status === 'error' ? <StateBlock state="error" onRetry={retry} />
              : session ? <NextSessionPill session={session} />
                : (
                  <div className={styles.none}>
                    <span>Nothing booked yet</span>
                    <Link href="/book-malayali-psychologists">Find a therapist</Link>
                  </div>
                )}
        </div>

        <div className={`${screen.card} ${styles.rest}`}>
          <Link href="/assessments" className={screen.row}>
            <Icon name="star-01" size={20} tone="current" />
            <span>Self help and assessments</span>
            <SizedIcon name="chevron-right" size={17} />
          </Link>
        </div>
      </div>
    </Screen>
  );
}
