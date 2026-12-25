'use client';

/**
 * Balance Sheet as at a date (Schedule III order: Equity & Liabilities, then Assets).
 * Worked out by the system: fixed assets (net of depreciation), receivable from Razorpay,
 * payable to therapists, TDS deducted on therapist payouts, reserves (profit to date).
 * Entered by hand (each with its date): bank & cash balances, capital, loans, deposits,
 * GST / TDS paid, other payables and receivables. The latest entry on or before the
 * Balance Sheet date is used. Until bank/cash and capital are entered the two sides won't
 * match; the difference is shown.
 */
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiAddLine, RiCloseLine, RiDeleteBinLine, RiPencilLine, RiPrinterLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { financeApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import { inr, todayIST, fmtDate, fyOf, Row, SectionTitle, Notice } from '@/components/finance/statementUi';
import { countOf } from '@/lib/format';
import LoadError from '@/components/finance/LoadError';
import { useFinanceLoad } from '@/components/finance/useFinanceLoad';
import { CARD, FIELD, FinancePage, LABEL, PageSpinner, TABLE, TableScroll } from '@/components/finance/financeUi';

const SECTION_LABEL = {
  equity: "Shareholders' / owner's funds",
  non_current_liability: 'Non-current liabilities',
  current_liability: 'Current liabilities',
  non_current_asset: 'Other non-current assets',
  cash_bank: 'Cash & bank balances',
  current_asset: 'Other current assets',
};

export default function BalanceSheetPage() {
  const { isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [asOf, setAsOf] = useState(todayIST());
  const [editing, setEditing] = useState(null); // item being added/edited

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated() || !(hasRole('finance') || hasRole('admin') || hasRole('superadmin'))) router.push('/');
  }, [authLoading, isAuthenticated, hasRole, router]);

  const read = useCallback(() => financeApi.getBalanceSheet(asOf), [asOf]);
  const { data, error, loading, reload: load } = useFinanceLoad(read, { ready: !authLoading });

  const fyEnd = fyOf(todayIST()).start;
  const t = data?.totals;
  const old = data?.not_tracked;
  const notTracked = [
    old?.razorpay?.amount > 0 && `${inr(old.razorpay.amount)} from ${countOf(old.razorpay.count, 'Razorpay payment')}`,
    old?.tds?.amount > 0 && `${inr(old.tds.amount)} of TDS from ${countOf(old.tds.payouts, 'payout')}`,
  ].filter(Boolean);
  const lines = (list) => list.map((x, i) => (
    <Row key={`${x.name}-${i}`} label={x.name} value={x.amount} indent={2}
      note={x.computed ? (x.detail ? `Worked out by the system · ${x.detail}` : 'Worked out by the system') : `Entered · balance on ${fmtDate(x.as_of)}`} />
  ));

  return (
    <FinancePage
      maxWidth="max-w-5xl"
      title="Balance Sheet"
      description="What the company owns and owes on a date."
      actions={
        <>
          <label className="flex items-center gap-1.5 text-body-regular text-text-secondary">As at
            <input type="date" value={asOf} onChange={(e) => e.target.value && setAsOf(e.target.value)} className={FIELD} />
          </label>
          <Button variant="ghost" size="small" onClick={() => setAsOf(todayIST())}>Today</Button>
          <Button variant="ghost" size="small" onClick={() => setAsOf(`${fyEnd}-03-31`)}>31 Mar {fyEnd}</Button>
          <Button variant="secondary" size="small" leadingIcon={RiPrinterLine} onClick={() => window.print()}>Print</Button>
        </>
      }
    >
        {error && <LoadError message={error} onRetry={load} retrying={loading} />}
        {loading && !data ? (
          <PageSpinner />
        ) : data && (
          <>
            {!data.ready.manual_items && <Notice>Bank balances, capital and loans need the database update first (RUN_PENDING_0029.sql).</Notice>}
            {/* null: what Razorpay held when the old system ended is not known, so neither "balanced" nor "differ" (2.1) */}
            {data.ready.manual_items && t.difference == null && (
              <Notice>Whether the two sides match is not known: how much of the old system’s payments Razorpay still held is missing for this date.</Notice>
            )}
            {data.ready.manual_items && Math.abs(t.difference) >= 1 && (
              <Notice tone={data.cash_bank_entered ? 'red' : 'amber'}>
                The two sides differ by <strong>{inr(t.difference, { dash: false })}</strong>.{' '}
                {data.cash_bank_entered
                  ? 'Check the bank and cash balances, capital, loans and opening reserves against your books for this date.'
                  : 'Enter your bank and cash balances, capital and any loans for this date below. Money that came in or went out of the bank is not tracked by the system, so this difference is mostly your bank balance.'}
              </Notice>
            )}
            {data.ready.manual_items && t.difference != null && Math.abs(t.difference) < 1 && <Notice tone="green">Balanced: assets equal equity and liabilities.</Notice>}

            <div className={`${CARD} p-4 sm:p-6 print:border-0`}>
              <div className="text-center mb-4">
                <h2 className="text-headline-semibold text-text-primary">Balance Sheet as at {fmtDate(data.as_of)}</h2>
                <div className="text-caption-1-regular text-text-secondary">amounts in ₹</div>
              </div>
              <TableScroll>
              <table className="w-full min-w-[360px] text-body-regular">
                <thead>
                  <tr className="text-caption-1-regular text-text-secondary border-b border-separator-border">
                    <th className="text-left font-medium py-1.5">Particulars</th>
                    <th className="text-right font-medium py-1.5">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <SectionTitle>I. Equity and liabilities</SectionTitle>
                  <Row label={SECTION_LABEL.equity} value={t.equity} bold indent={1} />
                  {lines(data.equity)}
                  <Row label={SECTION_LABEL.non_current_liability} value={t.non_current_liabilities} bold indent={1} />
                  {data.liabilities.non_current.length ? lines(data.liabilities.non_current) : <Row label="None entered (loans etc.)" value={0} indent={2} muted />}
                  <Row label={SECTION_LABEL.current_liability} value={t.current_liabilities} bold indent={1} />
                  {lines(data.liabilities.current)}
                  <Row label="Total equity and liabilities" value={t.equity_and_liabilities} bold top />

                  <SectionTitle>II. Assets</SectionTitle>
                  <Row label="Non-current assets" value={t.non_current_assets} bold indent={1} />
                  {data.assets.non_current.length ? lines(data.assets.non_current) : <Row label="No fixed assets yet" value={0} indent={2} muted note="Add laptops, furniture, equipment on the Fixed Assets page" />}
                  <Row label="Current assets" value={t.current_assets} bold indent={1} />
                  {lines(data.assets.current)}
                  <Row label="Total assets" value={t.assets} bold top />
                </tbody>
              </table>
              </TableScroll>
              {notTracked.length > 0 && (
                <p className="mt-3 text-caption-1-regular text-text-secondary">
                  Not in this sheet: {notTracked.join(' and ')} of the old system, which did not note what was paid out.
                </p>
              )}
              {data.fixed_assets.length > 0 && (
                <div className="mt-6">
                  <div className="text-caption-1-regular font-semibold uppercase tracking-wide text-accent-700 mb-1">Fixed assets schedule</div>
                  <TableScroll className="-mx-4 sm:-mx-6">
                  <table className={TABLE}>
                    <thead><tr><th>Category</th><th className="text-right!">Items</th><th className="text-right!">Cost</th><th className="text-right!">Depreciation to date</th><th className="text-right!">Net</th></tr></thead>
                    <tbody>
                      {data.fixed_assets.map((f) => (
                        <tr key={f.name}><td>{f.name}</td><td className="text-right">{f.count}</td><td className="text-right">{inr(f.cost)}</td><td className="text-right">{inr(f.depreciation)}</td><td className="text-right">{inr(f.net)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                  </TableScroll>
                </div>
              )}
            </div>

            {data.ready.manual_items && <ManualItems asOf={asOf} onChanged={load} editing={editing} setEditing={setEditing} />}
          </>
        )}
    </FinancePage>
  );
}

function ManualItems({ asOf, onChanged, editing, setEditing }) {
  const [msg, setMsg] = useState('');
  const read = useCallback(() => financeApi.getBalanceItems(), []);
  const { data: d, error, loading, reload: load } = useFinanceLoad(read);
  if (error) return <LoadError className="print:hidden" message={`The entered balances could not be loaded: ${error}`} onRetry={load} retrying={loading} />;
  if (!d) return null;
  const remove = async (it) => {
    if (!window.confirm(`Remove "${it.name}" (${fmtDate(it.as_of)})?`)) return;
    const r = await financeApi.deleteBalanceItem(it.id).catch((e) => ({ message: e?.message }));
    if (r?.success) { load(); onChanged(); } else setMsg(r?.message || 'Could not remove');
  };
  return (
    <div className={`${CARD} p-4 print:hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <h2 className="text-body-semibold text-text-primary">Entered balances</h2>
          <p className="text-caption-1-regular text-text-secondary">Bank, cash, capital, loans, deposits, GST and other items the system can&apos;t work out. Add a new row with a new date when a balance changes; older rows stay as history.</p>
        </div>
        <Button size="small" leadingIcon={RiAddLine} onClick={() => setEditing({ section: 'cash_bank', name: '', amount: '', as_of: asOf, notes: '' })}>Add balance</Button>
      </div>
      {msg && <p className="text-caption-1-regular text-text-destructive mb-2">{msg}</p>}
      {d.items.length === 0 ? (
        <p className="text-body-regular text-text-secondary py-4">Nothing entered yet. Start with your bank balance and capital.</p>
      ) : (
        <TableScroll className="-mx-4">
          <table className={TABLE}>
            <thead><tr><th>Date</th><th>Section</th><th>Item</th><th className="text-right!">Balance</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {d.items.map((it) => (
                <tr key={it.id}>
                  <td className="whitespace-nowrap">{fmtDate(it.as_of)}</td>
                  <td className="text-text-secondary">{SECTION_LABEL[it.section]}</td>
                  <td>{it.name}{it.notes && <span className="block text-caption-2-regular text-text-tertiary">{it.notes}</span>}</td>
                  <td className="text-right tabular-nums">{inr(it.amount, { dash: false })}</td>
                  <td className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="xs" iconOnly leadingIcon={RiPencilLine} aria-label={`Edit ${it.name}`} onClick={() => setEditing({ ...it, amount: String(it.amount) })} />
                    <Button variant="ghost" size="xs" iconOnly leadingIcon={RiDeleteBinLine} aria-label={`Remove ${it.name}`} onClick={() => remove(it)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      )}
      {editing && <ItemForm item={editing} hints={d.hints} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); onChanged(); }} />}
    </div>
  );
}

function ItemForm({ item, hints, onClose, onSaved }) {
  const [f, setF] = useState(item);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setSaving(true); setErr('');
    const r = await financeApi.saveBalanceItem({ section: f.section, name: f.name, amount: Number(f.amount), as_of: f.as_of, notes: f.notes || undefined }, f.id)
      .catch((e2) => ({ message: e2?.message }));
    setSaving(false);
    if (r?.success) onSaved(); else setErr(r?.message || 'Could not save');
  };
  const listId = `hints-${f.section}`;
  return (
    <div className="fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label="Balance">
      <form onSubmit={submit} className="w-full max-w-md rounded-xl bg-background-full shadow-xl">
        <div className="p-4 border-b border-separator-border flex items-center justify-between">
          <h2 className="text-body-semibold text-text-primary">{f.id ? 'Edit balance' : 'Add balance'}</h2>
          <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={onClose} />
        </div>
        <div className="p-4 space-y-3">
          <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Section</span>
            <select value={f.section} onChange={(e) => setF({ ...f, section: e.target.value })} className={`${FIELD} w-full`}>
              {Object.entries(SECTION_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Item</span>
            <input list={listId} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required placeholder={(hints[f.section] || [])[0]} className={`${FIELD} w-full`} />
            <datalist id={listId}>{(hints[f.section] || []).map((h) => <option key={h} value={h} />)}</datalist>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Balance (₹)</span>
              <input type="number" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required className={`${FIELD} w-full`} />
            </label>
            <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>On date</span>
              <input type="date" value={f.as_of} onChange={(e) => setF({ ...f, as_of: e.target.value })} required className={`${FIELD} w-full`} />
            </label>
          </div>
          <p className="text-caption-2-regular text-text-secondary">Enter the balance on that date, not the change. Use a negative number for items that reduce a section (e.g. drawings). TDS paid to the government is recorded on the TDS page.</p>
          <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Notes (optional)</span>
            <input value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} className={`${FIELD} w-full`} />
          </label>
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
