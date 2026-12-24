'use client';

/**
 * Razorpay settlements. Money paid through Razorpay reaches our bank a few days later (no
 * fixed day) after Razorpay takes its fee + GST. Each time a payout lands, Finance records it
 * here: what Razorpay collected and what reached the bank. The difference is saved as a
 * "Razorpay fees" expense, so it counts in expenses and net profit.
 *
 * <RazorpaySettlementPanel onSaved={() => …} />   full panel with the "Record" button (Expenses)
 * <RazorpaySettlementPanel compact />             numbers only (Dashboard)
 */
import { useCallback, useEffect, useState } from 'react';
import { RiAddLine, RiBankLine, RiCloseLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { financeApi, cachedRequest } from '@/lib/api/staff';
import LoadError from './LoadError';
import { CARD, FIELD, LABEL, TABLE, TEXTAREA, TableScroll } from './financeUi';
import { StatCard } from '@/components/admin/kit';
import { countOf, inrRounded as inr } from '@/lib/format';


const inr2 = (n) => `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

export default function RazorpaySettlementPanel({ compact = false, onSaved, refreshKey = 0 }) {
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [open, setOpen] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      const r = await cachedRequest('razorpay-summary', () => financeApi.getRazorpaySettlementSummary(), { force });
      if (!r?.data) throw new Error(r?.message || 'Could not load');
      setSummary(r.data);
      setLoadError('');
    } catch (e) {
      setSummary(null); // the figures of an earlier read must not stay up beside the error
      setLoadError(e?.message || 'Could not load');
    }
  }, []);
  useEffect(() => { load(refreshKey > 0); }, [load, refreshKey]);

  // Payments from before the new system, whose payout nobody noted: in no sum, so said beside it.
  const old = summary?.from_old_system;
  const tiles = [
    ['Collected via Razorpay', summary?.collected_via_razorpay, 'All successful Razorpay payments'],
    ['Settled to our bank', summary?.settled_received, `Gross settled ${inr(summary?.settled_gross)}`],
    ['Razorpay fees (expenses)', summary?.fees_recorded, 'Collected − received, per settlement'],
    ['Still with Razorpay', summary?.still_with_razorpay, old
      ? `Not yet paid out to us. ${inr(old.amount)} from ${countOf(old.count, 'payment')} of the old system ${old.count === 1 ? 'is' : 'are'} not in this sum. ${old.count === 1 ? 'Its' : 'Their'} payout was not noted there.`
      : 'Not yet paid out to us'],
  ];

  return (
    <div className={`${CARD} p-4 sm:p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2">
          <span className="rounded-lg bg-stat-card-icon-background p-2 text-accent-700"><RiBankLine className="size-4" aria-hidden /></span>
          <div>
            <h2 className="text-body-semibold text-text-primary">Razorpay settlements</h2>
            <p className="text-caption-1-regular text-text-secondary">Razorpay pays out every few days after taking its fee. Record each payout when it reaches the bank.</p>
          </div>
        </div>
        {!compact && (
          <Button size="small" leadingIcon={RiAddLine}
            onClick={() => setOpen(true)}>
            Record Razorpay settlement
          </Button>
        )}
      </div>
      {loadError ? (
        <LoadError message={loadError} onRetry={() => load(true)} />
      ) : (
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          {tiles.map(([label, value, hint]) => (
            <StatCard key={label} label={label} value={summary ? inr(value) : '…'} hint={hint} />
          ))}
        </div>
      )}
      {summary && summary.ready === false && (
        <p className="mt-2 text-caption-1-regular text-status-yellow-text">Recording settlements needs the database update (RUN_PENDING_0027.sql).</p>
      )}
      {!compact && summary?.recent?.length > 0 && (
        <TableScroll className="-mx-4 mt-4 sm:-mx-5">
          <table className={TABLE}>
            <thead>
              <tr className="text-left">
                <th>Received on</th>
                <th>Collected</th>
                <th>Received</th>
                <th>Fee</th>
                <th>Settlement ID</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {summary.recent.map((r) => (
                <tr key={r.id} className="text-text-secondary">
                  <td>{r.date ? new Date(`${r.date}T00:00:00`).toLocaleDateString('en-IN') : '—'}</td>
                  <td>{r.gross == null ? '—' : inr2(r.gross)}</td>
                  <td>{r.received == null ? '—' : inr2(r.received)}</td>
                  <td className="font-medium text-status-yellow-text">{inr2(r.fee)}</td>
                  <td className="font-mono">{r.reference_number || '—'}</td>
                  <td className="capitalize">{r.approval_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {open && (
        <SettlementForm
          stillWith={summary?.still_with_razorpay}
          onClose={() => setOpen(false)}
          onSaved={() => { setOpen(false); load(true); onSaved?.(); }}
        />
      )}
    </div>
  );
}

function SettlementForm({ onClose, onSaved, stillWith }) {
  const [date, setDate] = useState(todayIST());
  const [gross, setGross] = useState('');
  const [received, setReceived] = useState('');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const g = parseFloat(gross);
  const rcv = parseFloat(received);
  const fee = Number.isFinite(g) && Number.isFinite(rcv) ? Math.round((g - rcv) * 100) / 100 : null;
  const invalid = !(g > 0) || !(rcv >= 0) || rcv > g;

  const submit = async (e) => {
    e.preventDefault();
    if (invalid) return;
    setSaving(true); setErr('');
    try {
      const r = await financeApi.createRazorpaySettlement({ date, gross: g, received: rcv, reference_number: reference || undefined, notes: notes || undefined });
      if (r?.success) onSaved();
      else setErr(r?.message || 'Could not save');
    } catch (e2) {
      setErr(e2?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="km-scrim fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label="Record Razorpay settlement">
      <form onSubmit={submit} className="km-modal rounded-xl bg-background-full shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-separator-border flex items-center justify-between">
          <h2 className="text-body-semibold text-text-primary">Record Razorpay settlement</h2>
          <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} onClick={onClose} aria-label="Close" />
        </div>
        <div className="p-4 space-y-4">
          <p className="text-caption-1-regular text-text-secondary">
            Copy the figures from the Razorpay dashboard settlement.
            {stillWith > 0 ? ` About ${inr(stillWith)} is still with Razorpay.` : ''}
          </p>
          <label className="block">
            <span className={`block mb-1 ${LABEL}`}>Date it reached our bank</span>
            <input type="date" value={date} max={todayIST()} onChange={(e) => setDate(e.target.value)} required className={`${FIELD} w-full`} />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className={`block mb-1 ${LABEL}`}>Razorpay collected (₹)</span>
              <input type="number" min="0" step="0.01" value={gross} onChange={(e) => setGross(e.target.value)} required placeholder="e.g. 150000" className={`${FIELD} w-full`} />
            </label>
            <label className="block">
              <span className={`block mb-1 ${LABEL}`}>Received in bank (₹)</span>
              <input type="number" min="0" step="0.01" value={received} onChange={(e) => setReceived(e.target.value)} required placeholder="e.g. 125000" className={`${FIELD} w-full`} />
            </label>
          </div>
          <div className={`rounded-xl px-3 py-2 text-body-regular ${fee != null && !invalid ? 'bg-status-needs-marking-bg text-status-needs-marking-text' : 'bg-background-secondary-default text-text-secondary'}`}>
            {fee == null ? 'Razorpay fee = collected − received' : invalid ? 'Received can’t be more than collected.' : <>Razorpay fee: <strong>{inr2(fee)}</strong>, added to expenses as “Razorpay fees”.</>}
          </div>
          <label className="block">
            <span className={`block mb-1 ${LABEL}`}>Settlement ID (optional)</span>
            <input type="text" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="setl_…" className={`${FIELD} w-full`} />
          </label>
          <label className="block">
            <span className={`block mb-1 ${LABEL}`}>Notes (optional)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={`${TEXTAREA} w-full`} />
          </label>
          {err && <p className="text-body-regular text-text-destructive">{err}</p>}
        </div>
        <div className="p-4 border-t border-separator-border flex gap-3">
          <Button className="flex-1" type="submit" disabled={saving || invalid}>
            {saving ? 'Saving…' : 'Save settlement'}
          </Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
