'use client';

/**
 * TDS on therapist payouts — fixed 10% (section 194J, professional fees).
 * Deducted when a payout is marked as paid; owed to the government until a challan is paid
 * (by the 7th of the next month; March by 30 April). Record each challan here: the
 * Balance Sheet's "TDS payable" = deducted − paid. Quarter totals per therapist are the
 * figures for the 26Q return and Form 16A certificates.
 */
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiAddLine, RiArrowDownSLine, RiArrowRightSLine, RiCloseLine, RiDeleteBinLine, RiDownloadLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { StatCard } from '@/components/admin/kit';
import { financeApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import { inr, todayIST, fmtDate, fyOf, Notice } from '@/components/finance/statementUi';
import LoadError from '@/components/finance/LoadError';
import { useFinanceLoad } from '@/components/finance/useFinanceLoad';
import { CARD, FIELD, FinancePage, LABEL, PILL, TABLE, TableScroll } from '@/components/finance/financeUi';

const monthName = (ym) => new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
const STATUS = {
  overdue: ['Overdue', PILL.red],
  due: ['Due', PILL.amber],
  deposited: ['Paid', PILL.green],
  over: ['Paid (more than deducted)', PILL.green],
  none: ['No TDS', PILL.gray],
  old: ['Old system, please check', PILL.gray],
  future: ['—', 'bg-background-secondary-default text-text-tertiary'],
};

export default function FinanceTdsPage() {
  const { isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const curFy = fyOf(todayIST()).start;
  const [fy, setFy] = useState(curFy);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [openQ, setOpenQ] = useState({});

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated() || !(hasRole('finance') || hasRole('admin') || hasRole('superadmin'))) router.push('/');
  }, [authLoading, isAuthenticated, hasRole, router]);

  const read = useCallback(() => financeApi.getTds(fy), [fy]);
  const { data: d, error: loadError, loading, reload } = useFinanceLoad(read, { ready: !authLoading });
  const load = () => { setError(''); reload(); };

  const remove = async (dep) => {
    if (!window.confirm(`Remove the ${inr(dep.amount)} payment of ${fmtDate(dep.deposit_date)}?`)) return;
    const r = await financeApi.deleteTdsDeposit(dep.id).catch((e) => ({ message: e?.message }));
    if (r?.success) load(); else setError(r?.message || 'Could not remove');
  };

  const exportQuarter = (q) => {
    const rows = [['Therapist', 'Email', 'Payouts', 'Amount paid/credited (gross)', 'TDS deducted (10%)', 'Paid to therapist']];
    q.therapists.forEach((t) => rows.push([t.name, t.email || '', t.payouts, t.gross, t.tds, t.net]));
    rows.push(['Total', '', '', q.gross, q.tds, '']);
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = `TDS-194J-${d.label.replace(/\s+/g, '')}-Q${q.q}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  return (
    <FinancePage
      maxWidth="max-w-6xl"
      title="TDS"
      description="10% TDS (section 194J) taken from every therapist payout. It's the government's money until you pay the challan."
      actions={
        <select aria-label="Financial year" value={fy} onChange={(e) => setFy(Number(e.target.value))} className={FIELD}>
          {[curFy + 1, curFy, curFy - 1, curFy - 2].map((y) => <option key={y} value={y}>FY {y}-{String(y + 1).slice(2)}</option>)}
        </select>
      }
    >
        {error && <Notice tone="red">{error}</Notice>}
        {loadError && <LoadError message={loadError} onRetry={load} retrying={loading} />}
        {d && !d.deposits_ready && <Notice>Recording TDS payments needs the database update first (RUN_PENDING_0030.sql). Deducted amounts show already.</Notice>}
        {d && (
          <>
            {d.overdue_count > 0 && <Notice tone="red">{d.overdue_count} month{d.overdue_count > 1 ? 's are' : ' is'} overdue. Late TDS payments attract interest, so pay and record them soon.</Notice>}
            {d.from_old_system?.open > 0 && (
              <Notice>
                {inr(d.from_old_system.open, { dash: false })} of TDS was deducted in the old system, which did not note what was paid to the government. Check it once. Record a payment for the month where it was paid.
              </Notice>
            )}
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
              {[
                ['TDS deducted', d.totals.tds, `${d.label} · on ${inr(d.totals.gross, { dash: false })} of payouts`],
                ['Paid to government', d.totals.deposited, 'Challans recorded'],
                ['Still to pay', d.totals.outstanding, 'Shows as TDS payable on the Balance Sheet'],
                ['Next due', d.next_due ? d.next_due.amount : null, d.next_due ? `${monthName(d.next_due.month)} · by ${fmtDate(d.next_due.due)}${d.next_due.overdue ? ' (overdue)' : ''}` : 'Nothing due'],
              ].map(([l, v, h]) => (
                <StatCard key={l} label={l} value={inr(v, { dash: false })} hint={h}
                  valueClassName={l === 'Still to pay' && v > 0 ? 'text-text-destructive' : undefined} />
              ))}
            </div>

            <TableScroll className={CARD}>
              <table className={TABLE}>
                <thead>
                  <tr className="text-left">
                    {['Month deducted', 'Payouts', 'Gross paid', 'TDS 10%', 'Paid to govt', 'Still to pay', 'Due by', 'Status', ''].map((h) => <th key={h} className="whitespace-nowrap">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {d.months.map((m) => {
                    const [label, cls] = STATUS[m.status] || STATUS.none;
                    return [
                      <tr key={m.month} className={`border-t border-separator-border ${m.status === 'future' ? 'text-text-tertiary' : ''}`}>
                        <td className="whitespace-nowrap font-medium">{monthName(m.month)}</td>
                        <td className="text-right">{m.payouts || '—'}</td>
                        <td className="text-right tabular-nums">{inr(m.gross)}</td>
                        <td className="text-right tabular-nums">{inr(m.tds)}</td>
                        <td className="text-right tabular-nums">{inr(m.deposited)}</td>
                        <td className={`px-4 py-2 text-right tabular-nums ${m.outstanding> 0 ? 'font-semibold text-text-destructive' : ''}`}>{inr(m.outstanding)}</td>
                        <td className="whitespace-nowrap text-text-secondary">{['future', 'none', 'old'].includes(m.status) ? '—' : fmtDate(m.due)}</td>
                        <td><span className={`inline-flex rounded-full px-2 py-0.5 text-caption-1-regular font-medium whitespace-nowrap ${cls}`}>{label}</span></td>
                        <td className="text-right whitespace-nowrap">
                          {d.deposits_ready && m.status !== 'future' && (m.tds > 0 || m.deposited > 0) && (
                            <Button variant="secondary" size="xs" leadingIcon={RiAddLine} onClick={() => setForm({ period_month: m.month, deposit_date: todayIST(), amount: m.outstanding > 0 ? String(m.outstanding) : '', challan_no: '', notes: '' })}>
                              Record payment
                            </Button>
                          )}
                        </td>
                      </tr>,
                      ...m.deposits.map((dep) => (
                        <tr key={dep.id} className="bg-background-secondary-default/60 text-caption-1-regular text-text-secondary">
                          <td colSpan={4} className="pl-8! text-text-secondary">Paid {fmtDate(dep.deposit_date)}{dep.challan_no ? ` · challan ${dep.challan_no}` : ''}{dep.notes ? ` · ${dep.notes}` : ''}</td>
                          <td className="text-right tabular-nums">{inr(dep.amount)}</td>
                          <td colSpan={3} />
                          <td className="text-right"><Button variant="ghost" size="xs" iconOnly leadingIcon={RiDeleteBinLine} aria-label={`Remove payment of ${fmtDate(dep.deposit_date)}`} onClick={() => remove(dep)} /></td>
                        </tr>
                      )),
                    ];
                  })}
                  <tr className="bg-background-secondary-default [&>td]:font-semibold!">
                    <td>Total</td>
                    <td />
                    <td className="text-right tabular-nums">{inr(d.totals.gross)}</td>
                    <td className="text-right tabular-nums">{inr(d.totals.tds)}</td>
                    <td className="text-right tabular-nums">{inr(d.totals.deposited)}</td>
                    <td className="text-right tabular-nums">{inr(d.totals.outstanding)}</td>
                    <td colSpan={3} />
                  </tr>
                </tbody>
              </table>
            </TableScroll>

            <div className={`${CARD} p-4`}>
              <h2 className="text-body-semibold text-text-primary">Quarterly return (26Q) and therapist certificates (16A)</h2>
              <p className="text-caption-1-regular text-text-secondary mb-3">TDS per therapist for each quarter. Download a quarter for your CA.</p>
              <div className="space-y-2">
                {d.quarters.map((q) => (
                  <div key={q.q} className="rounded-lg border border-separator-border">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                      <button type="button" onClick={() => setOpenQ({ ...openQ, [q.q]: !openQ[q.q] })} aria-expanded={Boolean(openQ[q.q])} className="flex items-center gap-1.5 text-body-medium text-text-primary">
                        {openQ[q.q] ? <RiArrowDownSLine className="size-4 text-foreground-icon-secondary" aria-hidden /> : <RiArrowRightSLine className="size-4 text-foreground-icon-secondary" aria-hidden />}
                        {q.label}
                      </button>
                      <div className="flex flex-wrap items-center gap-4 text-caption-1-regular text-text-secondary">
                        <span>TDS {inr(q.tds, { dash: false })}</span>
                        <span>Paid {inr(q.deposited, { dash: false })}</span>
                        <span>Return due {fmtDate(q.return_due)}</span>
                        <span>{q.therapists.length} therapist{q.therapists.length === 1 ? '' : 's'}</span>
                        {q.therapists.length > 0 && <Button variant="ghost" size="xs" leadingIcon={RiDownloadLine} onClick={() => exportQuarter(q)}>CSV</Button>}
                      </div>
                    </div>
                    {openQ[q.q] && (
                      <div className="border-t border-separator-border overflow-x-auto">
                        {q.therapists.length === 0 ? <p className="px-3 py-3 text-caption-1-regular text-text-secondary">No payouts in this quarter.</p> : (
                          <table className={TABLE}>
                            <thead><tr className="text-left"><th>Therapist</th><th className="text-right!">Payouts</th><th className="text-right!">Gross</th><th className="text-right!">TDS 10%</th><th className="text-right!">Paid to them</th></tr></thead>
                            <tbody>
                              {q.therapists.map((t) => (
                                <tr key={t.psychologist_id}><td>{t.name}{t.email && <span className="block text-caption-2-regular text-text-tertiary">{t.email}</span>}</td><td className="text-right">{t.payouts}</td><td className="text-right">{inr(t.gross)}</td><td className="text-right font-medium">{inr(t.tds)}</td><td className="text-right">{inr(t.net)}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-caption-2-regular text-text-secondary">Deposit by the 7th of the next month (March: 30 April). The return is due 31 Jul, 31 Oct, 31 Jan and 31 May. Therapist PAN isn&apos;t stored here; your CA adds it when filing.</p>
            </div>
          </>
        )}
        {form && <DepositForm form={form} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
    </FinancePage>
  );
}

function DepositForm({ form, onClose, onSaved }) {
  const [f, setF] = useState(form);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setSaving(true); setErr('');
    const r = await financeApi.addTdsDeposit({ ...f, amount: Number(f.amount) }).catch((e2) => ({ message: e2?.message }));
    setSaving(false);
    if (r?.success) onSaved(); else setErr(r?.message || 'Could not save');
  };
  const input = `${FIELD} w-full`;
  return (
    <div className="km-scrim fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label="Record TDS payment">
      <form onSubmit={submit} className="km-modal rounded-xl bg-background-full shadow-xl w-full max-w-md">
        <div className="p-4 border-b border-separator-border flex items-center justify-between">
          <div className="text-body-semibold text-text-primary">Record TDS paid to government · {monthName(f.period_month)}</div>
          <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={onClose} />
        </div>
        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Amount paid (₹)</span><input type="number" min="0.01" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required className={input} /></label>
            <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Paid on</span><input type="date" value={f.deposit_date} max={todayIST()} onChange={(e) => setF({ ...f, deposit_date: e.target.value })} required className={input} /></label>
          </div>
          <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Challan / CIN no. (optional)</span><input value={f.challan_no} onChange={(e) => setF({ ...f, challan_no: e.target.value })} placeholder="From the challan receipt" className={input} /></label>
          <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Notes (optional)</span><input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} className={input} /></label>
          <p className="text-caption-2-regular text-text-secondary">This clears the TDS payable for {monthName(f.period_month)}. It isn&apos;t an expense: the therapist fee was already counted in full.</p>
          {err && <p className="text-body-regular text-text-destructive">{err}</p>}
        </div>
        <div className="p-4 border-t border-separator-border flex gap-3">
          <Button type="submit" disabled={saving} className="flex-1">{saving ? 'Saving…' : 'Save'}</Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
