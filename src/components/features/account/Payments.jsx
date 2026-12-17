'use client';

/**
 * Payments (/profile/payments) on shared parts and the 12 Dec colours (story 3.8;
 * Figma 8074:13442). It replaced payments2/Payments2.jsx and the SESSIONS2_CSS it
 * injected.
 *
 *   top bar          Back (to /profile; 3.12 changes Back), and Help on WhatsApp
 *   title            "Payments"
 *   refunds banner   only when a payment has a refund on its way; it opens /profile/refunds
 *   cards            MoneyCard: the amount and its badge (Paid, Refund in progress,
 *                    Refunded, Partly refunded), the order id with copy, when it was
 *                    paid (India time), the plan and therapist, and View Details when
 *                    the payment has a session
 *
 * The root carries data-k-skin="dec12", so the badges' marks (Icon12), the banner's
 * grey "View all" and the roles take the 12 Dec values. There is no sheet here.
 *
 * Live: /clients/payments, which lists only money actually taken (an unpaid order or
 * a failed attempt is not a payment), newest first, as koott-b sends it. Nothing is
 * recomputed here: the amount, the badge and the lines are koott-b's.
 */

import { useCallback, useEffect, useState } from 'react';
import { goBack } from '@/lib/clientJourney';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { MoneyCard } from '@/components/composites/MoneyCard';
import { Button } from '@/components/primitives/Button';
import { IconButton } from '@/components/primitives/IconButton';
import { Skeleton } from '@/components/primitives/Skeleton';
import { money, stampOf } from '@/lib/format';
import { IST } from '@/lib/sessionClock';
import { SUPPORT_WHATSAPP } from '@/lib/contact';
import { RefundsBanner } from './RefundsBanner';
import { Icon12, refOf } from './shared';
import styles from './account.module.css';

const HELP_TEXT = 'Hi Koott, I have a question about a payment.';

/** The badge on a card: Paid / Refund in progress / Refunded / Partly refunded (koott-b's `state`). */
export function badgeOf(p) {
  switch (p?.state) {
    case 'refund_pending': return { label: 'Refund in progress', icon: Icon12.waitingBlue };
    case 'refunded': return { label: 'Refunded', icon: Icon12.done };
    case 'part_refunded': return { label: 'Partly refunded', icon: Icon12.done };
    default: return { label: 'Paid', icon: Icon12.done };
  }
}

export default function Payments() {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');

  const [attempt, setAttempt] = useState(0);

  /* The one read: on mount, and again on "Try again" (which puts the skeleton back). */
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await clientApi.getPayments();
        if (!live) return;
        setRows(Array.isArray(r?.data?.payments) ? r.data.payments : []);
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

  const activeRefunds = rows.filter((p) => p.state === 'refund_pending').length;

  return (
    <div className={styles.page} data-k-skin="dec12" data-payments="">
      <div className={styles.shell}>
        <div className={styles.top}>
          <IconButton icon="chevron-left" aria-label="Go back" onPress={() => goBack(router, '/profile')} />
          <Button
            kind="secondary"
            size="sm"
            iconStart="help-circle"
            className={styles.help}
            href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(HELP_TEXT)}`}
            target="_blank"
            rel="noreferrer"
          >
            Help
          </Button>
        </div>

        <div className={styles.title}><h1 className={styles.h1}>Payments</h1></div>

        <div className={styles.body}>
          {status === 'loading' && (
            <div className={styles.list} aria-busy="true" aria-label="Loading your payments">
              <Skeleton shape="block" className={styles.skeleton} />
              <Skeleton shape="block" className={styles.skeleton} />
            </div>
          )}

          {status === 'error' && (
            <div className={styles.note} role="alert">
              <p className={styles.noteText}>We couldn’t load your payments just now.</p>
              <Button kind="secondary" size="sm" onPress={retry}>Try again</Button>
            </div>
          )}

          {status === 'ready' && rows.length === 0 && (
            <div className={styles.note}>
              <p className={styles.noteText}>No payments yet. Sessions you book and pay for will show here.</p>
            </div>
          )}

          {status === 'ready' && activeRefunds > 0 && (
            <RefundsBanner tone="brand" count={activeRefunds} onOpen={() => router.push('/profile/refunds')} />
          )}

          {status === 'ready' && rows.length > 0 && (
            <div className={styles.list}>
              {rows.map((p) => (
                <MoneyCard
                  key={p.id}
                  amountTone="brand"
                  amount={money(p.amount, p.currency)}
                  status={badgeOf(p)}
                  /* A Razorpay order id is case-sensitive, so it is shown as it is;
                     only a bare payment uuid is shortened. Copy takes the whole one. */
                  reference={p.order_id || refOf(p.id)}
                  copyValue={String(p.order_id || p.id)}
                  copyLabel="Copy the payment id"
                  when={stampOf(p.at, IST)}
                  note={[p.plan_label, p.therapist_name].filter(Boolean).join(' · ')}
                  onViewDetails={p.session_id ? () => router.push(`/profile/sessions/${p.session_id}`) : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
