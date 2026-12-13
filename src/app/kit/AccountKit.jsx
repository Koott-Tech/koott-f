'use client';

import { useState } from 'react';
import { PackCard } from '@/components/composites/PackCard';
import { SessionCard } from '@/components/composites/SessionCard';
import { Icon12 } from '@/components/features/account/shared';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 3.6: SessionCard, the account screens' session card (Figma 8063:4171 and
   8064:26300), in the 12 Dec look (data-k-skin="dec12" on this column, as My
   sessions puts it on its root). Account (3.5) reuses it.
   Story 3.7 adds PackCard (Figma 10098:9572), the session pack card Session details
   draws and Account (3.5) adopts, with and without the pack's validity.
   e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

const AT = new Date('2026-12-10T18:00:00+05:30');
const PAST = new Date('2026-11-26T18:00:00+05:30');
const meera = { name: 'Meera Nair', photo: '/avatars/maria-lubin.webp', role: 'Clinical psychologist' };
const arjun = { name: 'Arjun Varma' };
const ID = 'c81f2a90-3333-4c2d-9e03-000000000002';

export function AccountKit() {
  const [stars, setStars] = useState(0);
  const [opened, setOpened] = useState(0);
  const [booked, setBooked] = useState(0);
  const open = () => setOpened((n) => n + 1);
  return (
    <div className={styles.kit} id="kit-account" data-testid="account-kit" data-k-skin="dec12">
      <Section id="session-card" title="SessionCard" note="A session on the account screens. Compact: therapist, kind, status in words with its mark, the India day and time, the booking reference, and a footer that rates, shows your rating, says what was refunded, or is left off. Next: the session you go to next, with IST first and your own zone after it when it differs, the meeting link, a note and Join.">
        <div className={styles.cards} data-testid="session-card-demo">
          <Labelled label="Compact, to rate">
            <div className={styles.bookingCol}>
              <SessionCard therapist={meera} kind="Video call · 50 min" status={{ label: 'Completed', icon: Icon12.done }} startsAt={PAST} bookingId={ID}
                rating={{ value: stars, onRate: setStars }} onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Compact, refunded">
            <div className={styles.bookingCol}>
              <SessionCard therapist={arjun} kind="Video call · 50 min" status={{ label: 'Cancelled', icon: Icon12.cancelled }} startsAt={PAST} bookingId={ID}
                refunded="₹1,200 refunded" onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Compact, no footer">
            <div className={styles.bookingCol}>
              <SessionCard therapist={arjun} kind="In-person · 50 min" status={{ label: 'No Show', icon: Icon12.missed }} startsAt={PAST} bookingId={ID} onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Next, in India">
            <div className={styles.bookingCol}>
              <SessionCard variant="next" therapist={meera} startsAt={AT} clientTimeZone="Asia/Kolkata" meetUrl="https://meet.google.com/kot-tegt-abc"
                primary={{ label: 'Join Session', onPress: open }} onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Next, abroad (London)">
            <div className={styles.bookingCol}>
              <SessionCard variant="next" therapist={meera} startsAt={AT} clientTimeZone="Europe/London" meetUrl="https://meet.google.com/kot-tegt-abc"
                primary={{ label: 'Join Session', onPress: open }} onViewDetails={open} />
            </div>
          </Labelled>
        </div>
        <p data-testid="session-card-opened">Opened {opened} times</p>
      </Section>
      <Section id="pack-card" title="PackCard" note="A session pack: how many sessions, its validity when the pack has one, a pip for each session (a check once used, up to six), how many are left, and Book Follow-up while any are.">
        <div className={styles.cards} data-testid="pack-card-demo">
          <Labelled label="With validity">
            <div className={styles.bookingCol}>
              <PackCard total={3} left={2} validity="3 Months" onBook={() => setBooked((n) => n + 1)} />
            </div>
          </Labelled>
          <Labelled label="No validity in the data">
            <div className={styles.bookingCol}>
              <PackCard total={6} left={3} onBook={() => setBooked((n) => n + 1)} />
            </div>
          </Labelled>
          <Labelled label="All used">
            <div className={styles.bookingCol}>
              <PackCard total={3} left={0} validity="3 Months" />
            </div>
          </Labelled>
        </div>
        <p data-testid="pack-card-booked">Booked {booked} times</p>
      </Section>
    </div>
  );
}

export default AccountKit;
