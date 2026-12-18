'use client';

/**
 * Account (/profile) on shared parts and the 12 Dec design (story 3.5; Figma
 * "Account · A · One page" 8055:4157, with the saved NOTES block of 8080:31500).
 * It replaced account2/Account2.jsx and its injected ACCOUNT2_CSS.
 *
 * Five blocks, top to bottom:
 *   who you are    photo (Avatar 60), name (the page's one h1), phone, since
 *   shortcuts      My Sessions · Reports & Prescription · Help & Care Team
 *   session pack   PackCard: Session Pack, Validity (3.14), the pips, "n/N left",
 *                  Book Follow-up (/profile/packages, as before)
 *   next session   SessionCard "next": IST first (the client's own zone after it when
 *                  that is not IST), the meeting link, a note to the therapist (the
 *                  NOTES block once saved), Join inside its window, and the ⋮ menu
 *                  (SessionMenu: Add to calendar, Reschedule, Change therapist, Cancel
 *                  Booking: the last three open the change sheet here, story 5.2)
 *   the rest       Personal details, Payments, Self Help & Assessments, Time zone; then
 *                  Log out in its own grey card (A2)
 *
 * The root carries data-k-skin="dec12" and every overlay portals inside it (the note
 * sheet, the ⋮ menu, the change sheet), so the lime primary, forest label and black-60 scrim reach them.
 *
 * Live, the same calls and bodies as before: /clients/profile, /clients/sessions,
 * /clients/packages (a failed sessions or packs read shows StateBlock's error with Try
 * again in place of those two blocks, story 5.1); the note at /clients/sessions/:id/note; the calendar file and
 * link at /clients/sessions/:id/calendar(.ics). The three change actions open the
 * session's own page, where "Reschedule or cancel" leads to the 24-hour rules (5.2
 * brings a sheet). Log out signs out and goes Home.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UNSAFE_PortalProvider } from 'react-aria';
import { clientApi } from '@/lib/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { PackCard, packValidity } from '@/components/composites/PackCard';
import { isPlanPurchase, planExpired } from '@/lib/planPurchases';
import { SessionCard } from '@/components/composites/SessionCard';
import { StateBlock } from '@/components/composites/StateBlock';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { Icon } from '@/components/primitives/Icon';
import { IconButton } from '@/components/primitives/IconButton';
import { Skeleton } from '@/components/primitives/Skeleton';
import { goBack, joinLabel, packLeftToBook } from '@/lib/clientJourney';
import { countryOfZone, flagEmoji } from '@/lib/timeZoneCountry';
import { useJoinWindow } from '@/lib/useJoinWindow';
import { IST } from '@/lib/sessionClock';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { httpsOnly, openHttps } from '@/lib/httpsLink';
import SessionNote from './SessionNote';
import { SessionMenu } from './SessionMenu';
import { useChangeSheet } from './change/ChangeSheet';
import { placeOf, startOf, useCalendarActions } from './shared';
import shell from './account.module.css';
import styles from './AccountScreen.module.css';

const careLink = (text) => `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`;
const HELP_TEXT = 'Hi Koott, I need some help with my account.';

/* ── reading the server's shapes ─────────────────────────────────────────── */

const nameOf = (p) => [p?.first_name, p?.last_name].filter(Boolean).join(' ').trim();
const roleOf = (p) => p?.designation || p?.specialization
  || (Array.isArray(p?.area_of_expertise) ? p.area_of_expertise[0] : '') || 'Psychologist';
const meetLinkOf = (s) => httpsOnly(s?.google_meet_link || s?.google_meet_join_url || s?.google_calendar_link || '');
const photoOf = (p) => p?.cover_image_url || p?.profile_image || p?.image_url || '';
// Everyone gets the same Koott character for now (Figma 8055:4163); people cannot change it.
const DEFAULT_AVATAR = '/design/account2/avatar-default.webp';
const LIVE = ['booked', 'rescheduled', 'confirmed', 'pending'];
const HOUR = 60 * 60 * 1000;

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

/** The next session that has not happened yet (begun less than an hour ago at most), soonest first. */
export function nextSessionOf(rows, now) {
  const next = (Array.isArray(rows) ? rows : [])
    .filter((x) => LIVE.includes(String(x.status || '').toLowerCase()))
    .map((x) => ({ x, at: startOf(x) }))
    .filter((e) => e.at && e.at.getTime() > now - HOUR)
    .sort((a, b) => a.at - b.at)[0];
  return next ? { ...next.x, _at: next.at } : null;
}

/** The newest pack that still has sessions to book (a plan that has ended has none: story 8.2). */
export function openPackOf(packs) {
  return (Array.isArray(packs) ? packs : [])
    .filter((q) => packLeftToBook(q) > 0 && !(isPlanPurchase(q) && planExpired(q)))
    .sort((a, b) => new Date(b.purchased_at || 0) - new Date(a.purchased_at || 0))[0] || null;
}

/**
 * The Time zone row's value: "IST" for a client in India (Q17, matching the IST-first
 * badge), otherwise the country as before ("UK", "USA (EST)").
 */
export function zoneRowOf(tz) {
  const country = countryOfZone(tz);
  return { code: country.code, label: country.code === 'IN' ? 'IST' : (country.label || tz) };
}

/* ── small parts ─────────────────────────────────────────────────────────── */

/* Figma's chevron-right at 18, tertiary (8055:4187). */
const CHEV = (
  <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" className={styles.chev}>
    <path d="M6.75 4.5 11.25 9l-4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* A shortcut tile's icon: Figma's solid icons in neutral-400 (8055:4173, 4177, 4181). */
const shortcutIcon = (file) => (
  <span className={styles.shortcutIcon} aria-hidden="true">
    <img src={`/design/account/${file}.svg`} alt="" width={20} height={20} style={{ width: 20, height: 20 }} />
  </span>
);

function Row({ icon, label, onPress, children, chevron = true, className }) {
  return (
    <button type="button" className={`${styles.row} ${className || ''}`} onClick={onPress}>
      <Icon name={icon} size={20} tone="default" className={styles.rowIcon} />
      <span className={styles.rowLabel}>{label}</span>
      {children}
      {chevron ? CHEV : null}
    </button>
  );
}

/* ── the screen ──────────────────────────────────────────────────────────── */

export default function Account() {
  const router = useRouter();
  const rootRef = useRef(null);
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [session, setSession] = useState(null);
  const [pack, setPack] = useState(null);
  const [loading, setLoading] = useState(true);

  /* The client's own zone, which they set on Personal details, is what the second clock
     shows, not the clock of whatever machine they are on. The browser's zone is only the
     fallback, before the profile arrives or when they never set one. */
  const browserTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || IST, []);
  const tz = profile?.time_zone || browserTz;

  /* The profile is an extra: without it the name falls back to the signed-in user's, as
     before. The sessions and packs are not (story 5.1): if either read fails, the two
     blocks they fill become one StateBlock error, never "No session booked yet", and
     Try again re-runs both (not the profile). */
  const [failed, setFailed] = useState(false);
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
    (async () => {
      try {
        const [s, k] = await Promise.all([
          clientApi.getSessions({ page: 1, limit: 50 }),
          clientApi.getClientPackages(),
        ]);
        if (!live) return;
        setSession(nextSessionOf(s?.data?.sessions || s?.data || [], Date.now()));
        // The endpoint answers with data.clientPackages; the other two names are older shapes.
        setPack(openPackOf(k?.data?.clientPackages || k?.data?.packages || k?.data || []));
      } catch {
        if (live) setFailed(true);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, [attempt]);

  const retry = useCallback(() => {
    setFailed(false);
    setLoading(true);
    setAttempt((n) => n + 1);
  }, []);

  const fullName = nameOf(profile) || nameOf(user) || user?.email || 'Your account';
  const phone = profile?.phone_number || profile?.phone || user?.phone_number || '';
  const since = monthYear(profile?.created_at || user?.created_at);
  const zone = zoneRowOf(tz);

  const therapist = session?.psychologist;
  const meet = session ? meetLinkOf(session) : '';
  // In person (Figma 8064:25753): the address and Directions instead of the link and Join.
  const place = placeOf(session);
  // Join opens 15 minutes before; the hook turns it on at that minute on a page left open.
  const { now, joinable } = useJoinWindow(session?._at || null);
  const calendar = useCalendarActions(session?.id);

  const packTotal = Number(pack?.total_sessions || pack?.session_count || pack?.package?.session_count || 0);
  const packLeft = packLeftToBook(pack);

  // getSessions also lists assessment bookings, which the note endpoint does not know.
  const takesNote = session?.type !== 'assessment';
  const noteSaved = useCallback((value) => {
    setSession((s) => (s ? { ...s, client_note: value } : s));
  }, []);

  /* Story 5.2: Reschedule / Change therapist / Cancel Booking open the change sheet on
     this page (the URL stays); after a change the next session and the pack are read
     again, quietly. */
  const reread = useCallback(() => setAttempt((n) => n + 1), []);
  const change = useChangeSheet({ onChanged: reread, timeZone: tz });
  const openChange = change.open;
  const menuChange = useCallback((key) => openChange(session, key), [openChange, session]);
  // Opened straight from a link there is no in-app page to go back to, so Home (story 3.12's rule).
  const toBack = useCallback(() => goBack(router, '/'), [router]);

  const primary = !session ? null : place.inPerson
    /* Never disabled: directions are useful well before the session. With no address
       stored there is nowhere to point it. */
    ? (place.mapsUrl ? { label: 'Directions', href: place.mapsUrl } : null)
    : { label: joinLabel({ at: session._at, now, tz, hasLink: !!meet }), isDisabled: !meet || !joinable, onPress: () => openHttps(meet, 'noopener') };

  return (
    <UNSAFE_PortalProvider getContainer={() => rootRef.current}>
      <div className={shell.page} data-k-skin="dec12" data-account="" ref={rootRef}>
        <div className={shell.shell}>
          <div className={shell.top}>
            <IconButton icon="chevron-left" aria-label="Go back" onPress={toBack} />
          </div>

          <div className={styles.body}>
            {/* 1 — who you are */}
            <div className={styles.id}>
              <span className={styles.photo}>
                <Avatar name={fullName} src={DEFAULT_AVATAR} size={60} decorative className={styles.avatar} />
              </span>
              <div className={styles.idText}>
                <h1 className={styles.name}>{fullName}</h1>
                <div className={styles.meta}>
                  {phone && <span className={styles.phone}>{prettyPhone(phone)}</span>}
                  {phone && since && <span className={styles.dot} aria-hidden="true" />}
                  {since && <span className={styles.since}>{since}</span>}
                </div>
              </div>
            </div>

            {/* 2 — shortcuts */}
            <div className={styles.shortcuts}>
              <button type="button" className={styles.shortcut} onClick={() => router.push('/profile/sessions')}>
                {shortcutIcon('shortcut-sessions')}
                <span className={styles.shortcutLabel}>My<br />Sessions</span>
              </button>
              <button type="button" className={styles.shortcut} onClick={() => router.push('/profile/reports')}>
                {shortcutIcon('shortcut-reports')}
                <span className={styles.shortcutLabel}>Reports &amp;<br />Prescription</span>
              </button>
              <a className={styles.shortcut} href={careLink(HELP_TEXT)} target="_blank" rel="noreferrer">
                {shortcutIcon('shortcut-help')}
                <span className={styles.shortcutLabel}>Help &amp;<br />Care Team</span>
              </a>
            </div>

            {/* On a laptop these two become the main column; on a phone the wrapper is
                display:contents, so they sit straight in the body's column. */}
            <div className={styles.main}>
              {/* 3 and 4 could not be read (story 5.1): the error, with Try again. */}
              {failed && !loading ? <StateBlock state="error" onRetry={retry} /> : null}

              {/* 3 — session pack */}
              {failed && !loading ? null : loading && !pack ? <Skeleton shape="block" className={styles.skeleton} /> : pack ? (
                <PackCard
                  total={packTotal || packLeft}
                  left={packLeft}
                  validity={packValidity(pack)}
                  onBook={() => router.push('/profile/packages')}
                />
              ) : null}

              {/* 4 — the next session */}
              {failed && !loading ? null : loading && !session ? <Skeleton shape="block" className={styles.skeleton} /> : session ? (
                <div className={styles.next}>
                  <SessionCard
                    variant="next"
                    therapist={{ name: nameOf(therapist) || 'Your therapist', photo: photoOf(therapist), role: roleOf(therapist) }}
                    startsAt={session._at}
                    clientTimeZone={tz}
                    meetUrl={place.inPerson ? '' : meet}
                    place={place}
                    note={takesNote ? <SessionNote session={session} onSaved={noteSaved} /> : null}
                    primary={primary}
                    menu={<SessionMenu calendar={calendar} onChange={menuChange} />}
                  />
                  {calendar.busy && <span role="status" className={styles.status}>{calendar.busy === 'ics' ? 'Downloading…' : 'Opening…'}</span>}
                  {calendar.error && <span role="alert" className={styles.error}>{calendar.error}</span>}
                </div>
              ) : !loading ? (
                <div className={shell.note}>
                  <p className={shell.noteText}>No session booked yet.</p>
                  <Button kind="primary" size="sm" iconEnd="arrow-right" onPress={() => router.push('/book-malayali-psychologists')}>
                    Book a session
                  </Button>
                </div>
              ) : null}
            </div>

            {/* 5 — the rest, then Log out in its own card (A2; 10383:31965) */}
            <div className={styles.side}>
              <div className={styles.list}>
                <Row icon="user-01" label="Personal details" onPress={() => router.push('/profile/profile')} />
                <Row icon="credit-card-01" label="Payments" onPress={() => router.push('/profile/payments')} />
                <Row icon="asterisk-01" label="Self Help & Assessments" onPress={() => router.push('/assessments')} />
                {/* Display only: the time zone is set on Personal details. */}
                <div className={`${styles.row} ${styles.static}`}>
                  <Icon name="globe-01" size={20} tone="default" className={styles.rowIcon} />
                  <span className={styles.rowLabel}>Time zone</span>
                  <span className={styles.zone} title={tz}>
                    {zone.code === 'IN'
                      ? <img src="/design/account2/flag-in.svg" alt="" width={22} height={22} style={{ width: 22, height: 22 }} />
                      : zone.code
                        ? <span className={styles.flag} aria-hidden="true">{flagEmoji(zone.code)}</span>
                        : <Icon name="globe-01" size={20} tone="muted" />}
                    <span className={styles.zoneLabel}>{zone.label}</span>
                  </span>
                  {CHEV}
                </div>
              </div>
              <div className={styles.list}>
                <button type="button" className={`${styles.row} ${styles.logout}`} onClick={() => { logout?.(); router.push('/'); }}>
                  <Icon name="log-out-01" size={20} tone="muted" className={styles.rowIcon} />
                  <span className={styles.rowLabel}>Log out</span>
                </button>
              </div>
            </div>
          </div>
        </div>
        {change.sheet}
      </div>
    </UNSAFE_PortalProvider>
  );
}
