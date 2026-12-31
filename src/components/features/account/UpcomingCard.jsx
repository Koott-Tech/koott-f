'use client';

/**
 * A session still ahead, with everything the client can do to it (Figma 10946:9917
 * and the frames after it): My sessions draws one for each, Session details one.
 *
 *   ⋮            Add to calendar, Reschedule, Cancel booking (the change sheet); under
 *                24 hours the last two are off, with the reason under them
 *   the time     IST first; the time it was moved from struck above it
 *   the note     SessionNote (not on an assessment: koott-b keeps none there)
 *   the foot     "Join opens at …" until JOIN_EARLY_MS before, then Join session;
 *                in person, Get directions
 *
 *   <UpcomingCard session={s} at={date} clientTimeZone={tz} onChange={(session, key) => …}
 *     onNoteSaved={(value) => …} onOpen={…} />
 */

import { SessionCard } from '@/components/composites/SessionCard';
import { JOIN_EARLY_MS } from '@/lib/clientJourney';
import { timeIn } from '@/lib/format';
import { openHttps } from '@/lib/httpsLink';
import { CANCEL_WINDOW_HOURS } from '@/lib/policy';
import { IST } from '@/lib/sessionClock';
import { useJoinWindow } from '@/lib/useJoinWindow';
import SessionNote from './SessionNote';
import { SessionMenu } from './SessionMenu';
import { isAssessment, withinChangeWindow } from './change/changeRules';
import { meetOf, movedFrom } from './sessionData';
import { kindOf, nameOf, photoOf, placeOf, useCalendarActions } from './shared';
import styles from './UpcomingCard.module.css';

/** Why the ⋮ menu's two changes are off (10946:10768); how to ask for one is on the session's page. */
export const LOCKED_REASON = `Less than ${CANCEL_WINDOW_HOURS} hours to go, so moving and cancelling are off here. Our care team can help.`;

export function UpcomingCard({ session, at, clientTimeZone, onChange, onNoteSaved, onOpen }) {
  const calendar = useCalendarActions(session.id);
  const { now, joinable } = useJoinWindow(at);
  const who = session.psychologist;
  const place = placeOf(session);
  const meet = place.inPerson ? '' : meetOf(session);

  let primary = null;
  let wait = '';
  if (place.inPerson) {
    // Never held back: directions are useful well before. With no address there is nowhere to point it.
    if (place.mapsUrl) primary = { label: 'Get directions', icon: 'pin', href: place.mapsUrl };
  } else if (joinable && meet) {
    primary = { label: 'Join session', icon: 'video-recorder', onPress: () => openHttps(meet, 'noopener') };
  } else {
    const abroad = clientTimeZone && timeIn(at, clientTimeZone) !== timeIn(at, IST);
    wait = joinable ? 'Link on its way' : `Join opens at ${timeIn(new Date(at.getTime() - JOIN_EARLY_MS), IST)}${abroad ? ' IST' : ''}`;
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
        menu={(
          <SessionMenu
            calendar={calendar}
            onChange={(key) => onChange(session, key)}
            locked={withinChangeWindow(session, now) ? LOCKED_REASON : ''}
          />
        )}
        primary={primary}
        wait={wait}
        ready={!place.inPerson && Boolean(primary)}
        onOpen={onOpen}
      />
      {calendar.busy && <span role="status" className={styles.status}>{calendar.busy === 'ics' ? 'Downloading…' : 'Opening…'}</span>}
      {calendar.error && <span role="alert" className={styles.error}>{calendar.error}</span>}
    </div>
  );
}

export default UpcomingCard;
