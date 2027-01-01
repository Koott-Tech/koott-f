'use client';

/**
 * Refunds (/profile/refunds; Figma 10947:10099) and Refund details (/profile/refunds/[id];
 * 10947:10161; 1 Jan 2027).
 *
 *   Refunds          one list: those still being verified (`verifying`, story 5.8: koott-b
 *                    names no amount before staff have decided, so neither does the card,
 *                    and it has no details), those on their way, then the rest. A card: the
 *                    amount, "With you by …" or "Received …", its chip, the booking id, Details
 *   Refund details   "₹1,500 is on its way", where to and by when; the steps; the session;
 *                    the bill with Refund as its total; the booking id and how it was paid
 *
 * Live: /clients/refunds only, which is this client's own rows. Nothing is recomputed: the
 * amounts are koott-b's; the estimate is 7 working days after the refund was raised
 * (India's calendar). The method and paid-at are 3.14's; without a method the words say
 * "the account you paid from".
 */

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { StateBlock } from '@/components/composites/StateBlock';
import { Copy, SessionChip, sessionDate, sessionWhen, shortRef, SizedIcon } from '@/components/composites/SessionCard';
import { Avatar } from '@/components/primitives/Avatar';
import { Skeleton } from '@/components/primitives/Skeleton';
import { goBack } from '@/lib/clientJourney';
import { money, stampOf } from '@/lib/format';
import { BY_HAND_REFUND_RULE, PACK_REFUND_RULE } from '@/lib/policy';
import { IST } from '@/lib/sessionClock';
import { BillCard } from './BillCard';
import { Glass, Plain, Screen, screenStyles as screen } from './Screen';
import { nameOf, photoOf, startOf } from './shared';
import {
  NOT_COMING, accountOf, amountOf, expectedBy, isComing, isDone, isOpen, methodOf, stateOf, stepsOf, stillStands,
} from './refundState';
import styles from './Refunds.module.css';

/** The chip beside a refund: Refunded, On its way, In progress (stuck, staff settle it), or Closed. */
export function refundChip(r) {
  if (stateOf(r) === 'done') return { label: 'Refunded', tone: 'good' };
  if (isComing(r)) return { label: 'On its way', tone: 'info' };
  return { label: isOpen(r) ? 'In progress' : 'Closed' };
}

/** The booking a refund belongs to: the session's id, shortened; copy takes it whole. */
const bookingOf = (r) => String(r.session_id || r.id);

const dayWords = (iso) => (iso ? sessionDate(new Date(iso)) : '');
/** "Received Tue, 1 Dec", "With you by Fri, 8 Jan", or what happens next. */
export function whenBack(r) {
  if (isDone(r)) return `Received ${dayWords(r.refunded_at || r.updated_at)}`.trim();
  const due = isComing(r) ? expectedBy(r) : null;
  return due ? `With you by ${sessionDate(due)}` : NOT_COMING;
}

/** What the client read when cancelling, by koott-b's word for how the money comes back. */
const VERIFYING_NOTE = { after_check: PACK_REFUND_RULE, by_hand: BY_HAND_REFUND_RULE };

/** The client's refunds, after hydration: 'loading' | 'ready' | 'error'; retry reads again (5.1). */
function useRefunds() {
  const [rows, setRows] = useState([]);
  const [verifying, setVerifying] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await clientApi.getRefunds();
        if (!live) return;
        setRows(Array.isArray(r?.data?.refunds) ? r.data.refunds : []);
        setVerifying(Array.isArray(r?.data?.verifying) ? r.data.verifying : []);
        setStatus('ready');
      } catch {
        if (live) setStatus('error');
      }
    })();
    return () => { live = false; };
  }, [attempt]);
  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((n) => n + 1);
  }, []);
  return { rows, verifying, status, retry };
}

/* ── Refunds ─────────────────────────────────────────────────────────────── */

function RefundCard({ title, line, chip, booking, onOpen }) {
  return (
    <article className={screen.card} data-refund-card="">
      <div className={styles.head}>
        <Glass name="refund" size={48} />
        <span className={styles.headText}>
          <span className={styles.amount}>{title}</span>
          {line ? <span className={styles.when}>{line}</span> : null}
        </span>
        {chip ? <span className={chip.tone === 'info' ? styles.info : undefined}><SessionChip {...chip} /></span> : null}
      </div>
      <div className={styles.rule} />
      <div className={styles.foot}>
        <span className={styles.ref}>ID {shortRef(booking)}</span>
        {onOpen ? (
          <button type="button" className={styles.details} onClick={onOpen} aria-label={`Details of the refund of ${title}`}>
            Details <SizedIcon name="chevron-right" size={15} />
          </button>
        ) : null}
      </div>
    </article>
  );
}

export default function Refunds() {
  const router = useRouter();
  const { rows, verifying, status, retry } = useRefunds();
  const sorted = [...rows.filter(isOpen), ...rows.filter((r) => !isOpen(r))];

  return (
    <Screen name="refunds" title="Refunds" onBack={() => goBack(router, '/profile/sessions')} help>
      {status === 'loading' ? (
        <div aria-busy="true" aria-label="Loading your refunds"><Skeleton shape="block" className={screen.skeleton} /></div>
      ) : status === 'error' ? <StateBlock state="error" onRetry={retry} />
        : rows.length + verifying.length === 0 ? <Plain>No refunds on your account.</Plain> : (
          <div className={screen.list}>
            {verifying.map((r) => (
              <RefundCard key={r.id} title="Under verification" line={VERIFYING_NOTE[r.refund]} booking={bookingOf(r)} />
            ))}
            {sorted.map((r) => (
              <RefundCard
                key={r.id}
                title={money(amountOf(r), r.currency)}
                line={whenBack(r)}
                chip={refundChip(r)}
                booking={bookingOf(r)}
                onOpen={() => router.push(`/profile/refunds/${r.id}`)}
              />
            ))}
          </div>
        )}
    </Screen>
  );
}

/* ── Refund details ──────────────────────────────────────────────────────── */

const TICK = <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="m2.5 6.3 2.3 2.2 4.7-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;

function Progress({ refund }) {
  const steps = stepsOf(refund);
  return (
    <ol className={`${screen.card} ${styles.steps}`} aria-label="Refund progress">
      {steps.map((s, i) => (
        <li key={s.title} className={s.done ? styles.stepDone : styles.step}>
          <span className={styles.rail} aria-hidden="true">
            <span className={styles.dot}>{s.done ? TICK : null}</span>
            {i < steps.length - 1 ? <span className={steps[i + 1].done ? styles.lineDone : styles.railLine} /> : null}
          </span>
          <span className={styles.stepText}>
            <span className={styles.stepTitle}>{s.title}</span>
            {s.when ? <span className={styles.stepWhen}>{stampOf(s.when, IST)}</span> : s.note ? <span className={styles.stepWhen}>{s.note}</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The screen's heading and the line under it, for a refund done, on its way, or neither. */
function headOf(r, amount) {
  if (isDone(r)) return { title: `${amount} is back with you`, line: `To ${accountOf(r)} on ${dayWords(r.refunded_at || r.updated_at)}` };
  if (isComing(r)) {
    const due = expectedBy(r);
    return { title: `${amount} is on its way`, line: `To ${accountOf(r)}${due ? ` by ${sessionDate(due)}` : ''}` };
  }
  return { title: 'Refund', line: NOT_COMING };
}

export function RefundDetails({ refundId }) {
  const router = useRouter();
  const { rows, status: readStatus, retry } = useRefunds();
  const r = readStatus === 'ready' ? rows.find((x) => String(x.id) === String(refundId)) || null : null;
  const status = readStatus === 'ready' && !r ? 'missing' : readStatus;
  // Story 3.12: back through in-app history, else Refunds.
  const toRefunds = () => goBack(router, '/profile/refunds');

  if (status !== 'ready') {
    return (
      <Screen name="refund-details" title="Refund" onBack={toRefunds} help>
        {status === 'loading' ? <div aria-busy="true" aria-label="Loading your refund"><Skeleton shape="block" className={screen.skeleton} /></div>
          : status === 'error' ? <StateBlock state="error" onRetry={retry} />
            : <Plain>We couldn’t find that refund.</Plain>}
      </Screen>
    );
  }

  const amount = money(amountOf(r), r.currency);
  const { title, line } = headOf(r, amount);
  const session = r.session;
  const at = startOf(session);
  const who = session?.psychologist;
  const method = methodOf(r);
  const booking = bookingOf(r);
  // The bill's rows only when they come to the refund: "₹0" beside a pack session's refund,
  // or a part of the fee, would not add up.
  const fee = Number(session?.price ?? session?.amount) || 0;
  const off = Number(session?.discount_amount) || 0;
  const adds = fee > 0 && fee - off === Number(amountOf(r));

  return (
    <Screen name="refund-details" title={title} line={line} art="refund" onBack={toRefunds} help>
      <div className={styles.grid}>
        <div className={styles.column}>
          <Progress refund={r} />
          {session ? (
            <section className={`${screen.card} ${styles.who}`} aria-label="Session">
              <Avatar name={nameOf(who) || 'Your therapist'} src={photoOf(who) || undefined} size={44} decorative className={styles.photo} />
              <span className={styles.headText}>
                <span className={styles.name}>{nameOf(who) || 'Your therapist'}</span>
                {at ? <span className={styles.when}>{sessionWhen(at, { relative: false })}</span> : null}
              </span>
              {!stillStands(session) && <SessionChip label="Cancelled" />}
            </section>
          ) : null}
        </div>
        <div className={styles.column}>
          <BillCard
            fee={adds ? money(fee, 'INR') : ''}
            code={session?.coupon_code}
            off={adds && off > 0 ? money(off, 'INR') : ''}
            totalLabel="Refund"
            total={amount}
          />
          <div className={screen.small}>
            <span>ID {shortRef(booking)} <Copy value={booking} label="Copy the booking id" /></span>
            {method ? <span>Paid by {method.inline}</span> : null}
          </div>
        </div>
      </div>
    </Screen>
  );
}
