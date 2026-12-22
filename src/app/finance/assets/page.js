'use client';

/**
 * Fixed Assets register: laptops, furniture, equipment… bought for the company.
 * They sit on the Balance Sheet at cost less depreciation; depreciation (straight line over
 * the useful life) is the P&L expense. A purchase already entered on the Expenses page can be
 * moved here so it isn't counted twice. Day-to-day costs (travel, food, stationery) stay in
 * Expenses.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiAddLine, RiArrowLeftRightLine, RiCloseLine, RiDeleteBinLine, RiInboxUnarchiveLine, RiPencilLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { StatCard } from '@/components/admin/kit';
import { financeApi } from '@/lib/api/staff';
import { useAuth } from '@/contexts/AuthContext';
import { inr, todayIST, fmtDate, Notice } from '@/components/finance/statementUi';
import LoadError from '@/components/finance/LoadError';
import { useFinanceLoad } from '@/components/finance/useFinanceLoad';
import { loadAllPages } from '@/lib/loadAllPages';
import { CARD, FIELD, FinancePage, LABEL, TABLE, TableScroll } from '@/components/finance/financeUi';

const yrs = (m) => (m % 12 === 0 ? `${m / 12} yr${m === 12 ? '' : 's'}` : `${m} months`);

export default function FixedAssetsPage() {
  const { isAuthenticated, hasRole, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // { mode: 'new'|'edit'|'dispose'|'from_expense', ... }
  const [picking, setPicking] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated() || !(hasRole('finance') || hasRole('admin') || hasRole('superadmin'))) router.push('/');
  }, [authLoading, isAuthenticated, hasRole, router]);

  const read = useCallback(() => financeApi.getFixedAssets(), []);
  const { data: d, error: loadError, loading, reload } = useFinanceLoad(read, { ready: !authLoading });
  const load = () => { setError(''); reload(); };

  const totals = useMemo(() => {
    const live = (d?.assets || []).filter((a) => !a.disposed_date);
    return { cost: live.reduce((s, a) => s + a.cost, 0), dep: live.reduce((s, a) => s + a.accumulated_depreciation, 0), net: live.reduce((s, a) => s + a.book_value, 0), monthly: live.filter((a) => !a.fully_depreciated).reduce((s, a) => s + a.monthly_depreciation, 0) };
  }, [d]);

  const remove = async (a) => {
    if (!window.confirm(`Remove "${a.name}" from the register?${a.expense_id ? ' Its expense will count as an expense again.' : ''}`)) return;
    const r = await financeApi.deleteFixedAsset(a.id).catch((e) => ({ message: e?.message }));
    if (r?.success) load(); else setError(r?.message || 'Could not remove');
  };

  const blank = () => {
    const cats = d?.categories || {};
    const c = Object.keys(cats)[0] || 'Computers & IT equipment';
    return { mode: 'new', name: '', category: c, purchase_date: todayIST(), cost: '', salvage_value: '0', useful_life_months: String(cats[c] || 36), vendor: '', invoice_ref: '', notes: '' };
  };

  return (
    <FinancePage
      maxWidth="max-w-7xl"
      title="Fixed Assets"
      description="Things bought to use for years (laptops, furniture, equipment). Travel, food and other running costs go in Expenses."
      actions={d?.ready ? (
        <>
          <Button variant="secondary" size="small" leadingIcon={RiArrowLeftRightLine} onClick={() => setPicking(true)}>Move from Expenses</Button>
          <Button size="small" leadingIcon={RiAddLine} onClick={() => setForm(blank())}>Add asset</Button>
        </>
      ) : null}
    >
        {error && <Notice tone="red">{error}</Notice>}
        {loadError && <LoadError message={loadError} onRetry={load} retrying={loading} />}
        {d && !d.ready && <Notice>Fixed assets need the database update first (RUN_PENDING_0029.sql).</Notice>}
        {d?.ready && (
          <>
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
              {[['Cost of assets in use', totals.cost], ['Depreciation to date', totals.dep], ['Book value today', totals.net], ['Depreciation per month', totals.monthly]].map(([l, v]) => (
                <StatCard key={l} label={l} value={inr(v, { dash: false })} />
              ))}
            </div>
            <TableScroll className={CARD}>
              <table className={TABLE}>
                <thead>
                  <tr className="text-left">
                    {['Asset', 'Category', 'Bought', 'Cost', 'Life', 'Depreciation to date', 'Book value', 'Status', ''].map((h) => <th key={h} className="whitespace-nowrap">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {d.assets.length === 0 && <tr><td colSpan={9} className="py-10! text-center text-text-tertiary">No assets yet. Add one, or move a laptop / furniture purchase from Expenses.</td></tr>}
                  {d.assets.map((a) => (
                    <tr key={a.id}>
                      <td><span className="font-medium text-text-primary">{a.name}</span>{(a.vendor || a.invoice_ref) && <span className="block text-caption-2-regular text-text-tertiary">{[a.vendor, a.invoice_ref].filter(Boolean).join(' · ')}</span>}{a.expense_id && <span className="block text-caption-2-regular text-accent-700">Moved from Expenses</span>}</td>
                      <td className="text-text-secondary">{a.category}</td>
                      <td className="whitespace-nowrap">{fmtDate(a.purchase_date)}</td>
                      <td className="text-right tabular-nums">{inr(a.cost)}</td>
                      <td className="whitespace-nowrap text-text-secondary">{yrs(a.useful_life_months)}</td>
                      <td className="text-right tabular-nums">{inr(a.accumulated_depreciation)}</td>
                      <td className="text-right tabular-nums font-medium">{inr(a.book_value, { dash: false })}</td>
                      <td className="whitespace-nowrap">{a.disposed_date ? <span className="text-text-secondary">Sold / scrapped {fmtDate(a.disposed_date)}</span> : a.fully_depreciated ? <span className="text-status-yellow-text">Fully depreciated</span> : <span className="text-accent-700">In use · {inr(a.monthly_depreciation)}/month</span>}</td>
                      <td className="text-right whitespace-nowrap">
                        <Button variant="ghost" size="xs" iconOnly leadingIcon={RiPencilLine} aria-label={`Edit ${a.name}`} onClick={() => setForm({ mode: 'edit', ...a, cost: String(a.cost), salvage_value: String(a.salvage_value), useful_life_months: String(a.useful_life_months) })} />
                        {!a.disposed_date && <Button variant="ghost" size="xs" iconOnly leadingIcon={RiInboxUnarchiveLine} aria-label={`Sell or scrap ${a.name}`} title="Sold / scrapped" onClick={() => setForm({ mode: 'dispose', ...a, disposed_date: todayIST(), disposal_amount: '0' })} />}
                        <Button variant="ghost" size="xs" iconOnly leadingIcon={RiDeleteBinLine} aria-label={`Remove ${a.name}`} onClick={() => remove(a)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p className="text-caption-1-regular text-text-secondary">Depreciation: straight line, day by day, over the useful life down to the salvage value. Default lives: computers 3 years, office equipment 5, therapy equipment 8, furniture and electrical fittings 10 (editable per asset).</p>
          </>
        )}
        {form && <AssetForm form={form} categories={d?.categories || {}} onClose={() => setForm(null)} onSaved={() => { setForm(null); load(); }} />}
        {picking && <ExpensePicker onClose={() => setPicking(false)} onPick={(e) => { setPicking(false); setForm({ mode: 'from_expense', expense_id: e.id, name: e.description || e.display_category || e.category || '', category: 'Computers & IT equipment', purchase_date: e.date, cost: String(e.total_amount || e.amount), salvage_value: '0', useful_life_months: String((d?.categories || {})['Computers & IT equipment'] || 36), vendor: e.vendor_supplier || '', invoice_ref: e.reference_number || '', notes: '' }); }} />}
    </FinancePage>
  );
}

function AssetForm({ form, categories, onClose, onSaved }) {
  const [f, setF] = useState(form);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const dispose = f.mode === 'dispose';
  const title = { new: 'Add fixed asset', edit: 'Edit asset', dispose: `Sold / scrapped: ${f.name}`, from_expense: 'Record expense as a fixed asset' }[f.mode];
  const submit = async (e) => {
    e.preventDefault(); setSaving(true); setErr('');
    const body = dispose
      ? { disposed_date: f.disposed_date, disposal_amount: Number(f.disposal_amount || 0) }
      : { name: f.name, category: f.category, purchase_date: f.purchase_date, cost: Number(f.cost), salvage_value: Number(f.salvage_value || 0), useful_life_months: Number(f.useful_life_months), vendor: f.vendor, invoice_ref: f.invoice_ref, notes: f.notes };
    const call = f.mode === 'new' ? financeApi.createFixedAsset(body)
      : f.mode === 'from_expense' ? financeApi.fixedAssetFromExpense(f.expense_id, body)
        : financeApi.updateFixedAsset(f.id, body);
    const r = await call.catch((e2) => ({ message: e2?.message }));
    setSaving(false);
    if (r?.success) onSaved(); else setErr(r?.message || 'Could not save');
  };
  const monthly = Number(f.cost) > 0 && Number(f.useful_life_months) > 0 ? (Number(f.cost) - Number(f.salvage_value || 0)) / Number(f.useful_life_months) : null;
  const input = `${FIELD} w-full`;
  return (
    <div className="km-scrim fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <form onSubmit={submit} className="km-modal rounded-xl bg-background-full shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="p-4 border-b border-separator-border flex items-center justify-between">
          <div className="text-body-semibold text-text-primary">{title}</div>
          <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={onClose} />
        </div>
        <div className="p-4 space-y-3">
          {f.mode === 'from_expense' && <p className="text-caption-1-regular text-accent-700 bg-accent-50 rounded-lg px-3 py-2">The expense stays on the Expenses page but stops counting in the P&amp;L; this asset&apos;s depreciation counts instead.</p>}
          {dispose ? (
            <>
              <p className="text-caption-1-regular text-text-secondary">Book value now {inr(f.book_value, { dash: false })}. The sale price minus the book value is a gain or loss in the P&amp;L.</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Date</span><input type="date" value={f.disposed_date} onChange={(e) => setF({ ...f, disposed_date: e.target.value })} required className={input} /></label>
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Sold for (₹, 0 if scrapped)</span><input type="number" min="0" step="0.01" value={f.disposal_amount} onChange={(e) => setF({ ...f, disposal_amount: e.target.value })} className={input} /></label>
              </div>
            </>
          ) : (
            <>
              <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>What is it</span><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required placeholder="e.g. Dell laptop for front desk" className={input} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Category</span>
                  <select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value, useful_life_months: String(categories[e.target.value] || f.useful_life_months) })} className={input}>
                    {Object.keys(categories).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Bought on</span><input type="date" value={f.purchase_date} onChange={(e) => setF({ ...f, purchase_date: e.target.value })} required className={input} /></label>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Cost (₹)</span><input type="number" min="0" step="0.01" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} required className={input} /></label>
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Useful life (months)</span><input type="number" min="1" max="600" value={f.useful_life_months} onChange={(e) => setF({ ...f, useful_life_months: e.target.value })} required className={input} /></label>
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Salvage value (₹)</span><input type="number" min="0" step="0.01" value={f.salvage_value} onChange={(e) => setF({ ...f, salvage_value: e.target.value })} className={input} /></label>
              </div>
              {monthly != null && <p className="text-caption-1-regular text-text-secondary">Depreciation ≈ {inr(monthly, { dash: false })} a month for {yrs(Number(f.useful_life_months))}.</p>}
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Vendor (optional)</span><input value={f.vendor || ''} onChange={(e) => setF({ ...f, vendor: e.target.value })} className={input} /></label>
                <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Invoice no. (optional)</span><input value={f.invoice_ref || ''} onChange={(e) => setF({ ...f, invoice_ref: e.target.value })} className={input} /></label>
              </div>
              <label className="block text-body-regular"><span className={`block mb-1 ${LABEL}`}>Notes (optional)</span><input value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} className={input} /></label>
            </>
          )}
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

function ExpensePicker({ onClose, onPick }) {
  const [q, setQ] = useState('');
  // Both kinds, every page: a purchase missing here would be entered a second time.
  const read = useCallback(async () => {
    const [a, b] = await Promise.all(['additional', 'subscription'].map((expenseType) => loadAllPages(
      (page, limit) => financeApi.getExpenses({ expenseType, page, limit }),
      { rowsOf: (data) => data.expenses || [], limit: 1000 },
    )));
    return { data: [...a, ...b].sort((x, y) => String(y.date).localeCompare(String(x.date))) };
  }, []);
  const { data: list, error, loading, reload } = useFinanceLoad(read);
  const shown = (list || []).filter((e) => !q || `${e.description} ${e.category} ${e.custom_category} ${e.vendor_supplier}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="km-scrim fixed inset-0 bg-neutral-950/50 flex items-center justify-center z-50 p-4" role="dialog" aria-modal="true" aria-label="Pick an expense">
      <div className="km-modal rounded-xl bg-background-full shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="p-4 border-b border-separator-border flex items-center justify-between gap-3">
          <div className="text-body-semibold text-text-primary">Which expense was a laptop, furniture or equipment purchase?</div>
          <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Close" onClick={onClose} />
        </div>
        <div className="p-3 border-b border-separator-border"><input value={q} aria-label="Search expenses" onChange={(e) => setQ(e.target.value)} placeholder="Search description, category, vendor" className={`${FIELD} w-full`} /></div>
        <div className="overflow-y-auto">
          {error ? <LoadError className="m-3" message={error} onRetry={reload} retrying={loading} /> : !list ? <p className="p-6 text-body-regular text-text-secondary">Loading…</p> : shown.length === 0 ? <p className="p-6 text-body-regular text-text-secondary">No expenses found.</p> : (
            <table className={TABLE}>
              <tbody>
                {shown.map((e) => (
                  <tr key={e.id} className="hover:bg-background-secondary-hover cursor-pointer" onClick={() => onPick(e)}>
                    <td className="whitespace-nowrap text-text-secondary">{fmtDate(e.date)}</td>
                    <td><span className="text-text-primary">{e.description || '—'}</span><span className="block text-caption-2-regular text-text-tertiary">{e.display_category || e.custom_category || e.category}{e.vendor_supplier ? ` · ${e.vendor_supplier}` : ''}</span></td>
                    <td className="text-right tabular-nums">{inr(e.total_amount || e.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
