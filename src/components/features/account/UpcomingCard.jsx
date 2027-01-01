'use client';

/**
 * A session still ahead, with everything the client can do to it (Figma 10946:9917
 * and the frames after it): My sessions draws one for each, Session details one.
 *
 *   the strip    inside the last hour: "Starts in 40 min", then "Started 2 min ago"
 *   ⋮            Add to calendar, Reschedule, Change therapist, Cancel booking (the change
 *                sheet); under 24 hours the last three are grey and open the reason
 *   the time     IST first; the time it was moved from struck above it
 *   the note     SessionNote (not on an assessment: koott-b keeps none there)
 *   the foot     "Join opens at 6:50 PM"; in the last hour "Join opens in 30 min"; from 10
 *                minutes before (lib/useJoinWindow) Join session, and Join now from the
 *                start until the session ends; in person, "See you on Saturday"
 *
 *   <UpcomingCard session={s} at={date} clientTimeZone={tz} onChange={(session, key) => …}
 *     onNoteSaved={(value) => …} onOpen={…} />
 */

import { SessionCard } from '@/components/composites/SessionCard';
import { timeIn } from '@/lib/format';
import { openHttps } from '@/lib/httpsLink';
import { IST } from '@/lib/sessionClock';
import { JOIN_OPENS_MS, useJoinWindow } from '@/lib/useJoinWindow';
import SessionNote from './SessionNote';
import { SessionMenu } from './SessionMenu';
import { isAssessment, withinChangeWindow } from './change/changeRules';
import { daysAway, endOf, meetOf, movedFrom } from './sessionData';
import { kindOf, nameOf, photoOf, placeOf, useCalendarActions } from './shared';
import styles from './UpcomingCard.module.css';

/** "Starts in 40 min", "Starting now", "Started 2 min ago"; '' outside the last hour and the session. */
function stripOf({ phase, minutes }) {
  if (phase === 'soon' || phase === 'open') return `Starts in ${minutes} min`;
  if (phase === 'started') return minutes < 1 ? 'Starting now' : `Started ${minutes} min ago`;
  return '';
}

/** "See you on Saturday"; "See you today" and "tomorrow" close to it. */
function seeYou(at, now) {
  const away = daysAway(at, now);
  if (!away.startsWith('in ')) return `See you ${away}`;
  return `See you on ${new Intl.DateTimeFormat('en-IN', { timeZone: IST, weekday: 'long' }).format(at)}`;
}

export function UpcomingCard({ session, at, clientTimeZone, onChange, onNoteSaved, onOpen }) {
  const calendar = useCalendarActions(session.id);
  const join = useJoinWindow(at, endOf(session, at));
  const { now, phase, joinable } = join;
  const who = session.psychologist;
  const place = placeOf(session);
  const meet = place.inPerson ? '' : meetOf(session);

  let primary = null;
  let wait = '';
  if (place.inPerson) {
    wait = seeYou(at, now);
  } else if (joinable && meet) {
    primary = { label: phase === 'started' ? 'Join now' : 'Join session', icon: 'video-recorder', onPress: () => openHttps(meet, 'noopener') };
  } else if (joinable) {
    wait = 'Link on its way';
  } else if (phase === 'soon') {
    wait = `Join opens in ${join.opensIn} min`;
  } else if (phase === 'over') {
    wait = 'This session has ended';
  } else {
    const abroad = clientTimeZone && timeIn(at, clientTimeZone) !== timeIn(at, IST);
    wait = `Join opens at ${timeIn(new Date(at.getTime() - JOIN_OPENS_MS), IST)}${abroad ? ' IST' : ''}`;
  }

  return (
    <div className={styles.wrap}>
      <SessionCard
        variant="next"
        therapist={{ name: nameOf(who) || 'Your therapist', photo: photoOf(who), role: who?.designation || kindOf(session) }}
        startsAt={at}
        was={movedFrom(session)}
        clientTimeZone={clientTimeZone}
        meetUrl={meet}
        place={place}
        note={isAssessment(session) ? null : <SessionNote session={session} onSaved={onNoteSaved} />}
        noteSaved={Boolean(session.client_note)}
        menu={(
          <SessionMenu
            calendar={calendar}
            onChange={(key) => onChange(session, key)}
            locked={withinChangeWindow(session, now)}
          />
        )}
        primary={primary}
        wait={wait}
        strip={stripOf(join)}
        soon={phase === 'soon' || (joinable && !primary)}
        ready={joinable}
        onOpen={onOpen}
      />
      {calendar.busy && <span role="status" className={styles.status}>{calendar.busy === 'ics' ? 'Downloading…' : 'Opening…'}</span>}
      {calendar.error && <span role="alert" className={styles.error}>{calendar.error}</span>}
    </div>
  );
}

export default UpcomingCard;
