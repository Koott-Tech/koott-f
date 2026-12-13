'use client';

/**
 * Payments — Koott 2.0.
 *
 * Built to the Figma file "Koott 2.0" (EzLwBjoYNqTa9RMEmOfyQO), section Home (WIP),
 * screen "Payments" (8074:13442), drawn at 402 px. It is the same chassis as Refunds
 * (top bar, title, an "Active refunds" banner, a column of 370 cards), so it is drawn
 * with the sessions2 stylesheet and its shared helpers rather than a copy of them.
 *
 * Reads /clients/payments: only money that was actually taken (an unpaid order or a
 * failed attempt is not listed), newest first, each with what came back, the plan it
 * bought and the therapist. Nothing here is mock data.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { clientApi } from '@/lib/api/client';
import { SESSIONS2_CSS } from '@/components/sessions2/sessions2.css';
import { CopyButton, Icon, refOf } from '@/components/features/account/shared';
import { money, stampOf } from '@/lib/format';
import { SUPPORT_WHATSAPP } from '@/lib/contact';

const CARE_WHATSAPP = SUPPORT_WHATSAPP; // lib/contact

/** The badge on a card: Paid / Refund in progress / Refunded / Partly refunded. */
function markOf(p) {
  switch (p.state) {
    case 'refund_pending': return { label: 'Refund in progress', icon: Icon.waiting };
    case 'refunded': return { label: 'Refunded', icon: Icon.done };
    case 'part_refunded': return { label: 'Partly refunded', icon: Icon.done };
    default: return { label: 'Paid', icon: Icon.done };
  }
}

function PaymentCard({ p, tz, onOpen }) {
  const mark = markOf(p);
  const ref = p.order_id || p.id;
  const line = [p.plan_label, p.therapist_name].filter(Boolean).join(' · ');
  return (
    <article className="s2-card">
      <div className="s2-card-top">
        <div className="s2-meta">
          <span className="s2-amount">{money(p.amount, p.currency)}</span>
          <span className="s2-status">{mark.icon}{mark.label}</span>
        </div>
        <div className="s2-meta">
          <span className="s2-id">
            <span className="s2-id-k">ID:</span>
            {/* A Razorpay order id is case-sensitive, so it is shown as it is; only a
                bare payment uuid is shortened. */}
            <span className="s2-id-v">{p.order_id || refOf(p.id)}</span>
            <CopyButton value={String(ref)} label="Copy the payment id" />
          </span>
          <span className="s2-id-v">{stampOf(p.at, tz)}</span>
        </div>
      </div>
      {line && (
        <>
          <div className="s2-div" />
          <div className="s2-card-foot"><span className="s2-foot-note">{line}</span></div>
        </>
      )}
      {p.session_id && <button type="button" className="s2-card-cta" onClick={onOpen}>View Details</button>}
    </article>
  );
}

export default function Payments2() {
  const router = useRouter();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata', []);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const r = await clientApi.getPayments();
      setRows(Array.isArray(r?.data?.payments) ? r.data.payments : []);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const activeRefunds = rows.filter((p) => p.state === 'refund_pending').length;

  return (
    <div className="s2">
      <style dangerouslySetInnerHTML={{ __html: SESSIONS2_CSS }} />
      <div className="s2-shell">
        <div className="s2-top">
          <button type="button" className="s2-back" onClick={() => router.push('/profile')} aria-label="Go back">{Icon.back}</button>
          <a className="s2-help" href={`https://wa.me/${CARE_WHATSAPP}?text=${encodeURIComponent('Hi Koott, I have a question about a payment.')}`} target="_blank" rel="noreferrer">
            {Icon.help}Help
          </a>
        </div>
        <div className="s2-title"><h1>Payments</h1></div>

        <div className="s2-body is-list">
          {status === 'loading' && (
            <div className="s2-list" aria-busy="true" aria-label="Loading your payments">
              <div className="s2-skeleton" />
              <div className="s2-skeleton" />
            </div>
          )}

          {status === 'error' && (
            <div className="s2-note" role="alert">
              <p>We couldn’t load your payments just now.</p>
              <button type="button" className="s2-help" onClick={load}>Try again</button>
            </div>
          )}

          {status === 'ready' && rows.length === 0 && (
            <div className="s2-note">
              <p>No payments yet. Sessions you book and pay for will show here.</p>
            </div>
          )}

          {status === 'ready' && activeRefunds > 0 && (
            <button type="button" className="s2-banner" onClick={() => router.push('/profile/refunds')}>
              <span className="s2-banner-icon">{Icon.refresh}</span>
              <span className="s2-banner-text">Active refunds: {activeRefunds}</span>
              <span className="s2-banner-all">View all {Icon.chevGreen}</span>
            </button>
          )}

          {status === 'ready' && rows.length > 0 && (
            <div className="s2-list">
              {rows.map((p) => (
                <PaymentCard key={p.id} p={p} tz={tz} onOpen={() => router.push(`/profile/sessions/${p.session_id}`)} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
