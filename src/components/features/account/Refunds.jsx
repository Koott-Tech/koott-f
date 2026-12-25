'use client';

/**
 * Refunds (/profile/refunds) and Refund details (/profile/refunds/[id]) on shared parts
 * and the 12 Dec design (story 3.9; Figma 8063:4520 the list, 8063:4596 one refund).
 * They replaced sessions2/Refunds2.jsx and the SESSIONS2_CSS it injected.
 *
 *   Refunds          Back (to /profile/sessions; 3.12 changes Back), Help on WhatsApp,
 *                    "Refunds", then "In progress" and "Completed", each refund a
 *                    MoneyCard: the amount, its mark, the booking id with copy, the day
 *                    it was raised, "Expected by …" / "Credited on …", View Details.
 *                    First come those still being verified (`verifying`, story 5.8): the
 *                    day and what the client read when cancelling; koott-b names no amount
 *                    before staff have decided, so neither does the card, and it has no details
 *   Refund details   a flat peach hero: glass Back and Help with "Refund" between them,
 *                    then what happens to the money in a sentence. The status card
 *                    (booking id, the mark, the amount and where it goes, the timeline),
 *                    the session (40 px photo, a grey "Cancelled" chip), the bill
 *                    (coupon and what it saved), View invoice (/profile/receipts), and
 *                    the IDs block: the booking id, and "Paid on <IST day, time> · <method>"
 *
 * Both roots carry data-k-skin="dec12". There is no sheet on either page.
 *
 * Live: /clients/refunds only, which is this client's own rows: the whole refund queue
 * lives behind the admin's /refunds and is not theirs to see. Nothing is recomputed:
 * the amounts are koott-b's; the estimate is 7 working days after the refund was raised
 * (India's calendar), and is called an estimate. The method and paid-at are 3.14's;
 * without a method the words say "the account you paid from", as before.
 */

import { useCallback, useEffect, useState } from 'react';
import { goBack } from '@/lib/clientJourney';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { Bill, PriceRow } from '@/components/composites/Bill';
import { StateBlock } from '@/components/composites/StateBlock';
import { MoneyCard } from '@/components/composites/MoneyCard';
import { Copy } from '@/components/composites/SessionCard';
import { Avatar } from '@/components/primitives/Avatar';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { Skeleton } from '@/components/primitives/Skeleton';
import { StatusPill } from '@/components/primitives/StatusPill';
import { dayOf, money, stampOf, whenOf } from '@/lib/format';
import { IST } from '@/lib/sessionClock';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { BY_HAND_REFUND_RULE, PACK_REFUND_RULE, refundOnItsWayLine, refundSentLine } from '@/lib/policy';
import { Icon12, kindOf, nameOf, photoOf, refOf, startOf } from './shared';
import {
  NOT_COMING, accountOf, amountOf, footOf, isComing, isDone, isOpen, paidOnOf, refundedWithoutPrice, stateOf, stepsOf, stillStands, toAccountOf,
} from './refundState';
import shell from './account.module.css';
import styles from './Refunds.module.css';

export const REFUND_HELP_TEXT = 'Hi Koott, I have a question about a refund.';
const HELP_HREF = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(REFUND_HELP_TEXT)}`;

const IN_PROGRESS = { label: 'In progress', icon: Icon12.waiting };
/** Nobody has decided yet (the user's word, 25 December). */
const UNDER_VERIFICATION = { label: 'Under verification', icon: Icon12.waiting };

/** The mark beside a refund: Completed, In progress (the orange clock), or Closed. */
export function refundMark(r) {
  switch (stateOf(r)) {
    case 'done': return { label: 'Completed', icon: Icon12.done };
    case 'open': return IN_PROGRESS;
    default: return { label: 'Closed', icon: Icon12.cancelled };
  }
}

/** The booking a refund belongs to: the session's id, shortened; copy takes it whole. */
const bookingOf = (r) => String(r.session_id || r.id);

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

function HelpButton({ glass = false }) {
  return (
    <Button kind="secondary" size="sm" iconStart="help-circle" className={glass ? shell.glassHelp : shell.help}
      href={HELP_HREF} target="_blank" rel="noreferrer">
      Help
    </Button>
  );
}

/* ── Refunds ─────────────────────────────────────────────────────────────── */

export default function Refunds() {
  const router = useRouter();
  const { rows, verifying, status, retry } = useRefunds();
  const open = rows.filter(isOpen);
  const closed = rows.filter((r) => !isOpen(r));

  const common = (r) => ({
    reference: refOf(bookingOf(r)),
    copyValue: bookingOf(r),
    copyLabel: 'Copy the booking id',
    when: dayOf(r.created_at, IST),
  });
  const card = (r) => (
    <MoneyCard
      key={r.id}
      {...common(r)}
      amount={money(amountOf(r), r.currency)}
      status={refundMark(r)}
      note={footOf(r)}
      onViewDetails={() => router.push(`/profile/refunds/${r.id}`)}
    />
  );

  return (
    <div className={shell.page} data-k-skin="dec12" data-refunds="">
      <div className={shell.shell}>
        <div className={shell.top}>
          <IconButton icon="chevron-left" aria-label="Go back" onPress={() => goBack(router, '/profile/sessions')} />
          <HelpButton />
        </div>

        <div className={shell.title}><h1 className={shell.h1}>Refunds</h1></div>

        <div className={`${shell.body} ${styles.listBody}`}>
          {status === 'loading' && (
            <div aria-busy="true" aria-label="Loading your refunds">
              <Skeleton shape="block" className={shell.skeleton} />
            </div>
          )}
          {status === 'error' && <StateBlock state="error" onRetry={retry} />}
          {status === 'ready' && rows.length + verifying.length === 0 && <div className={shell.note}><p className={shell.noteText}>No refunds on your account.</p></div>}

          {open.length + verifying.length > 0 && (
            <>
              <h2 className={styles.group}>In progress</h2>
              <div className={shell.list}>
                {verifying.map((r) => (
                  <MoneyCard key={r.id} {...common(r)} status={UNDER_VERIFICATION} note={VERIFYING_NOTE[r.refund]} />
                ))}
                {open.map(card)}
              </div>
            </>
          )}

          {closed.length > 0 && <h2 className={`${styles.group} ${styles.later}`}>Completed</h2>}
          {closed.length > 0 && <div className={shell.list}>{closed.map(card)}</div>}
        </div>
      </div>
    </div>
  );
}

/* ── Refund details ──────────────────────────────────────────────────────── */

/** "28 Nov 2026, 3:45 PM" in India's time; the step's note (or a dash) with no time. */
const stepWhen = (s) => (s.when ? stampOf(s.when, IST) : s.note || '—');

function Timeline({ refund }) {
  const steps = stepsOf(refund);
  return (
    <ol className={styles.steps} aria-label="Refund progress">
      {steps.map((s, i) => (
        <li className={`${styles.step}${s.done ? ` ${styles.done}` : ''}`} key={s.title}>
          <span className={styles.rail} aria-hidden="true">
            <span className={styles.dot} />
            {/* The rail is lime up to the last step that is done, grey after it. */}
            {i < steps.length - 1 && <span className={`${styles.line}${steps[i + 1].done ? ` ${styles.lit}` : ''}`} />}
          </span>
          <span className={styles.stepText}>
            <span className={styles.stepTitle}>{s.title}</span>
            <span className={styles.stepWhen}>{stepWhen(s)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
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
      <div className={shell.page} data-k-skin="dec12" data-refund-details="">
        <div className={shell.shell}>
          <div className={shell.top}>
            <IconButton icon="chevron-left" aria-label="Go back" onPress={toRefunds} />
            <HelpButton />
          </div>
          <div className={shell.title}><h1 className={shell.h1}>Refund</h1></div>
          <div className={shell.body}>
            {status === 'loading'
              ? <div aria-busy="true" aria-label="Loading your refund"><Skeleton shape="block" className={shell.skeleton} /></div>
              : status === 'error' ? <StateBlock state="error" onRetry={retry} /> : (
                <div className={shell.note}>
                  <p className={shell.noteText}>We couldn’t find that refund.</p>
                </div>
              )}
          </div>
        </div>
      </div>
    );
  }

  const done = isDone(r);
  const coming = isComing(r);
  const amount = money(amountOf(r), r.currency);
  const mark = refundMark(r);
  const session = r.session;
  const at = startOf(session);
  const who = session?.psychologist;
  const fee = Number(session?.price ?? session?.amount) || 0;
  const off = Number(session?.discount_amount) || 0;
  const paid = Number(session?.amount ?? fee) || 0;
  const paidOn = paidOnOf(r);
  const booking = bookingOf(r);

  return (
    <div className={shell.page} data-k-skin="dec12" data-refund-details="">
        <div className={`${shell.hero} ${styles.hero}`}>
          <div className={shell.shell}>
            <div className={`${shell.top} ${styles.top}`}>
              <IconButton icon="chevron-left" aria-label="Go back" className={shell.glass} onPress={toRefunds} />
              <span className={styles.topTitle}>Refund</span>
              <HelpButton glass />
            </div>
            <div className={shell.heroText}>
              <h1 className={shell.heroTitle}>{done ? 'Refund completed' : coming ? 'Refund on its way' : 'Refund'}</h1>
              <p className={shell.heroLine}>
                {done
                  ? refundSentLine(amount, accountOf(r), dayOf(r.refunded_at || r.updated_at, IST))
                  : coming ? refundOnItsWayLine(amount, accountOf(r)) : NOT_COMING}
              </p>
            </div>
          </div>
        </div>

        <div className={shell.shell}>
          <div className={`${shell.body} ${styles.detail}`}>
            <div className={styles.main}>
              <section className={styles.panel} aria-label="Refund status">
                <div className={styles.kv}>
                  <span className={styles.kvStrong}>Booking ID</span>
                  <span className={styles.status}>{mark.icon}{mark.label}</span>
                </div>
                <div className={styles.kv}>
                  <span className={styles.id}>
                    <span className={styles.idK}>ID:</span>
                    <span className={styles.idV}>{refOf(booking)}</span>
                    <Copy value={booking} label="Copy the booking id" />
                  </span>
                  <span className={styles.idV}>{dayOf(r.created_at, IST)}</span>
                </div>
                <div className={styles.rule} />
                <div className={styles.amount}>
                  <div className={`${styles.kv} ${styles.amountRow}`}><span>Refund amount</span><span>{amount}</span></div>
                  <div className={`${styles.kv} ${styles.amountSub}`}><span>{toAccountOf(r)}</span><span>{amount}</span></div>
                </div>
                <div className={styles.rule} />
                <Timeline refund={r} />
              </section>

              {session && (
                <section className={styles.section} aria-labelledby="refund-session-title">
                  <h2 className={styles.sectionTitle} id="refund-session-title">Session</h2>
                  <div className={styles.card}>
                    <div className={styles.who}>
                      <Avatar name={nameOf(who) || 'Your therapist'} src={photoOf(who) || undefined} size={40} decorative />
                      <span className={styles.whoText}>
                        <span className={styles.name}>{nameOf(who) || 'Your therapist'}</span>
                        <span className={styles.whoLine}>{at ? whenOf(at, IST) : kindOf(session)}</span>
                      </span>
                      {!stillStands(session) && <StatusPill tone="quiet">Cancelled</StatusPill>}
                    </div>
                  </div>
                </section>
              )}
            </div>

            <div className={styles.side}>
              {session && (
                <section className={styles.section} aria-labelledby="refund-billing-title">
                  <h2 className={styles.sectionTitle} id="refund-billing-title">Billing details</h2>
                  {!refundedWithoutPrice(session, r) && <Bill
                    roomy
                    totalLabel="Total paid"
                    total={money(paid, 'INR')}
                    saved={off > 0 ? `You saved ${money(off, 'INR')} on this booking` : null}
                    savedTone="green"
                    savedArt={(
                      <span className={shell.couponArt} aria-hidden="true">
                        <img src="/design/account/coupon-saved.svg" alt="" width={58} height={51} style={{ width: 58, height: 51 }} />
                      </span>
                    )}
                    className={styles.bill}
                  >
                    <PriceRow label="Session fee" value={money(fee, 'INR')} />
                    {off > 0 && <PriceRow label={`Coupon ${session.coupon_code || ''}`.trim()} value={`− ${money(off, 'INR')}`} tone="success" />}
                  </Bill>}
                </section>
              )}

              <Button kind="secondary" size="lg" fullWidth className={styles.invoice} onPress={() => router.push('/profile/receipts')}>
                View invoice
              </Button>

              <div className={styles.ids}>
                <div className={styles.idBlock}>
                  <span className={styles.idsK}>Booking ID</span>
                  <span className={`${styles.idsV} ${styles.idsRef}`}>
                    {refOf(booking)}
                    <Copy value={booking} label="Copy the booking id" />
                  </span>
                </div>
                {paidOn && (
                  <div className={styles.idBlock}>
                    <span className={styles.idsK}>Paid on</span>
                    <span className={styles.idsV}>{paidOn}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
    </div>
  );
}
