'use client';

/**
 * The next session in one line: photo, when it is, who with and how far away, and View
 * (to My sessions), which is Join while the session can be joined. Account draws it in its column (Figma 10947:10595, a lime View); Home
 * floats it above the page (10904:8760, a dark one).
 *
 *   <NextSessionPill session={nextSessionOf(rows, now)} />
 *   <NextSessionFloat />     Home: only for a signed-in client with a session ahead
 */

import clsx from 'clsx';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useFrameSession } from '@/components/site/useFrameSession';
import { sessionWhen } from '@/components/composites/SessionCard';
import { Avatar } from '@/components/primitives/Avatar';
import { clientApi } from '@/lib/api/client';
import { openHttps } from '@/lib/httpsLink';
import { useJoinWindow } from '@/lib/useJoinWindow';
import { useAnyOverlayOpen } from '@/lib/openOverlays';
import '@/styles/session-tokens.css';
import { daysAway, endOf, firstNameOf, meetOf, nextSessionOf } from './sessionData';
import { nameOf, photoOf, placeOf, startOf } from './shared';
import styles from './NextSession.module.css';

export function NextSessionPill({ session, floating = false, className, ...rest }) {
  const at = session._at || startOf(session);
  const who = session.psychologist;
  const { joinable } = useJoinWindow(at, endOf(session, at));
  const meet = joinable && !placeOf(session).inPerson ? meetOf(session) : '';
  // Drawn only once the sessions are read, so the browser's own zone is known.
  const clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <section className={clsx(styles.pill, floating && styles.floating, className)} aria-label="Next session" {...rest}>
      <Avatar name={nameOf(who) || 'Your therapist'} src={photoOf(who) || undefined} size={44} decorative className={styles.photo} />
      <span className={styles.text}>
        <span className={styles.when}>{sessionWhen(at, { clientTimeZone })}</span>
        <span className={styles.who}>{`With ${firstNameOf(who) || 'your therapist'}, ${daysAway(at)}`}</span>
      </span>
      {meet
        ? <button type="button" className={styles.view} aria-label="Join your session" onClick={() => openHttps(meet, 'noopener')}>Join</button>
        : <Link href="/profile/sessions" className={styles.view} aria-label="View your next session">View</Link>}
    </section>
  );
}

export function NextSessionFloat() {
  const { kind } = useFrameSession();
  const covered = useAnyOverlayOpen();
  const [session, setSession] = useState(null);
  const isClient = kind === 'client';

  useEffect(() => {
    if (!isClient) { setSession(null); return undefined; }
    let live = true;
    clientApi.getSessions({ page: 1, limit: 50 })
      .then((r) => { if (live) setSession(nextSessionOf(r?.data?.sessions || r?.data || [], Date.now())); })
      .catch(() => { /* an extra: Home is the same without it */ });
    return () => { live = false; };
  }, [isClient]);

  // The floating contact button moves up while the card is there (NextSession.module.css).
  const shown = Boolean(session);
  useEffect(() => {
    if (!shown) return undefined;
    const root = document.documentElement;
    root.setAttribute('data-k-next-session', '');
    return () => root.removeAttribute('data-k-next-session');
  }, [shown]);

  if (!session) return null;
  return <NextSessionPill session={session} floating data-next-session-float="" data-covered={covered || undefined} inert={covered} />;
}

export default NextSessionFloat;
