'use client';

import { useState } from 'react';
import { MoneyCard } from '@/components/composites/MoneyCard';
import { PackCard } from '@/components/composites/PackCard';
import { SessionCard } from '@/components/composites/SessionCard';
import { Icon12 } from '@/components/features/account/shared';
import { Labelled, Section } from './KitLayout';
import styles from './kit.module.css';

/* Story 3.6: SessionCard, the account screens' session card (Figma 10946:9917 and
   10947:9915), in the 12 Dec look (data-k-skin="dec12" on this column, as My
   sessions puts it on its root). Account (3.5) reuses it.
   Story 3.7 adds PackCard (Figma 10098:9572), the session pack card Session details
   draws and Account (3.5) adopts, with and without the pack's validity.
   Story 3.8 adds MoneyCard (Figma 8074:13442), the Payments card the Refunds list
   (3.9) takes too.
   e2e/journeys/kit.journey.mjs checks them at 390 and 1280. */

const AT = new Date('2026-12-10T18:00:00+05:30');
const WAS = new Date('2026-12-09T18:00:00+05:30');
const PAST = new Date('2026-11-26T18:00:00+05:30');
const meera = { name: 'Meera Nair', photo: '/avatars/maria-lubin.webp', role: 'Clinical psychologist' };
const arjun = { name: 'Arjun Varma' };
const ID = 'c81f2a90-3333-4c2d-9e03-000000000002';

export function AccountKit() {
  const [stars, setStars] = useState(0);
  const [opened, setOpened] = useState(0);
  const [booked, setBooked] = useState(0);
  const [money, setMoney] = useState(0);
  const open = () => setOpened((n) => n + 1);
  return (
    <div className={styles.kit} id="kit-account" data-testid="account-kit" data-k-skin="dec12">
      <Section id="session-card" title="SessionCard" note="A session on the account screens. Past: therapist, day and time in India, its chip, and a foot that rates, says what was refunded or gives the booking reference, with Details. Next: a session still ahead, with IST first and your own zone after it when it differs, the time it was moved from, the meeting link, a note, and Join session or when joining opens.">
        <div className={styles.cards} data-testid="session-card-demo">
          <Labelled label="Past, to rate">
            <div className={styles.bookingCol}>
              <SessionCard therapist={meera} status={{ label: 'Done', tone: 'good' }} startsAt={PAST} bookingId={ID}
                rating={{ value: stars, onRate: setStars }} onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Past, refunded">
            <div className={styles.bookingCol}>
              <SessionCard therapist={arjun} status={{ label: 'Cancelled' }} startsAt={PAST} bookingId={ID}
                refunded="₹1,200 refunded" onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Past, missed">
            <div className={styles.bookingCol}>
              <SessionCard therapist={arjun} status={{ label: 'Missed' }} startsAt={PAST} bookingId={ID} onViewDetails={open} />
            </div>
          </Labelled>
          <Labelled label="Next, in India">
            <div className={styles.bookingCol}>
              <SessionCard variant="next" therapist={meera} startsAt={AT} clientTimeZone="Asia/Kolkata" meetUrl="https://meet.google.com/kot-tegt-abc"
                primary={{ label: 'Join session', icon: 'video-recorder', onPress: open }} ready onOpen={open} />
            </div>
          </Labelled>
          <Labelled label="Next, abroad (London), moved">
            <div className={styles.bookingCol}>
              <SessionCard variant="next" therapist={meera} startsAt={AT} was={WAS} clientTimeZone="Europe/London" meetUrl="https://meet.google.com/kot-tegt-abc"
                wait="Join opens at 5:45 PM IST" onOpen={open} />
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
      <Section id="money-card" title="MoneyCard" note="Money on the account screens: the amount and its status in words with its mark, the reference with copy and when, a line under a rule, and View Details when there is something to open.">
        <div className={styles.cards} data-testid="money-card-demo">
          <Labelled label="Paid, with details">
            <div className={styles.bookingCol}>
              <MoneyCard amount="₹3,399" status={{ label: 'Paid', icon: Icon12.done }} reference="order_Pk1HnJ5cX2eW8f" copyLabel="Copy the payment id"
                when="16 Nov 2026, 6:12 PM" note="3 session pack · Meera Nair" onViewDetails={() => setMoney((n) => n + 1)} />
            </div>
          </Labelled>
          <Labelled label="Refund in progress">
            <div className={styles.bookingCol}>
              <MoneyCard amount="₹999" status={{ label: 'Refund in progress', icon: Icon12.waiting }} reference="order_Pq7XkE2mT9aZ1c" copyLabel="Copy the payment id"
                when="16 Nov 2026, 6:12 PM" note="1 session · Arjun Varma" onViewDetails={() => setMoney((n) => n + 1)} />
            </div>
          </Labelled>
          <Labelled label="Partly refunded, nothing to open">
            <div className={styles.bookingCol}>
              <MoneyCard amount="₹3,600" status={{ label: 'Partly refunded', icon: Icon12.done }} reference="D4C3B2A1" copyValue={ID} copyLabel="Copy the payment id"
                when="28 Nov 2026, 9:45 AM" note="3 session pack · Arjun Varma" />
            </div>
          </Labelled>
        </div>
        <p data-testid="money-card-opened">Opened {money} times</p>
      </Section>
    </div>
  );
}

export default AccountKit;
