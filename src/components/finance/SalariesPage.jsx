'use client';

/**
 * Finance → Salaries: everyone on HR's list of people (therapists and other staff, with
 * their email), the monthly salary Finance records for each, and the totals.
 * On BoardUI kit parts since story 16.2 (same calls, totals, CSV and words).
 */
import { useCallback, useMemo, useState } from 'react';
import { peopleApi } from '@/lib/api/staff';
import LoadError from '@/components/finance/LoadError';
import { useFinanceLoad } from '@/components/finance/useFinanceLoad';
import { inr } from '@/lib/format';
import { Button } from '@/components/board/base/buttons/button';
import { PillTab, PillTabList } from '@/components/board/base/tabs/pill-tab';
import { CARD, FIELD, KitPage } from '@/components/admin/kit/pageUi';
import { cx } from '@/lib/board/cx';

export default function SalariesPage() {
  const read = useCallback(async () => ({ data: await peopleApi.list() }), []);
  const { data, setData, error: loadError, loading, reload } = useFinanceLoad(read);
  const [err, setErr] = useState('');
  const [kind, setKind] = useState('all');
  const [drafts, setDrafts] = useState({});
  const [saved, setSaved] = useState({});

  const people = useMemo(() => (data?.people || []).filter((p) => p.active && p.role !== 'superadmin')
    .filter((p) => kind === 'all' || (kind === 'therapists' ? p.type === 'psychologist' : p.type === 'user'))
    .sort((a, b) => a.name.localeCompare(b.name)), [data, kind]);
  const total = people.reduce((a, p) => a + Number(drafts[p.key] ?? p.salaryMonthly ?? 0), 0);

  const save = async (p) => {
    const value = drafts[p.key];
    try {
      await peopleApi.update(p.type, p.id, { salary_monthly: value === '' ? null : Number(value) });
      setSaved({ ...saved, [p.key]: true });
      setData((d) => ({ ...d, people: d.people.map((x) => (x.key === p.key ? { ...x, salaryMonthly: value === '' ? null : Number(value) } : x)) }));
      setTimeout(() => setSaved((s) => ({ ...s, [p.key]: false })), 1500);
    } catch (e) { setErr(e.message); }
  };
  const exportCsv = () => {
    const rows = [['Name', 'Email', 'Role', 'Job title', 'Teams', 'Monthly salary (INR)'],
      ...people.map((p) => [p.name, p.email, p.roleLabel, p.jobTitle || '', (p.teams || []).map((t) => t.name).join('; '), p.salaryMonthly ?? ''])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `koott-salaries-${new Date().toISOString().slice(0, 7)}.csv`;
    a.click();
  };

  return (
    <KitPage
      title="Salaries"
      maxWidth="max-w-6xl"
      description={<>Monthly total: <strong className="text-text-primary">{data ? inr(total) : '—'}</strong></>}
      actions={<Button variant="secondary" onClick={exportCsv} disabled={!data}>Download CSV</Button>}
    >
      <PillTabList aria-label="Who" className="w-max max-w-full flex-wrap">
        {[['all', 'Everyone'], ['therapists', 'Therapists'], ['staff', 'Other staff']].map(([v, l]) => (
          <PillTab key={v} isSelected={kind === v} onSelect={() => setKind(v)}>{l}</PillTab>
        ))}
      </PillTabList>
      {err && <div role="alert" className="rounded-lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">{err}</div>}
      {loadError ? <LoadError message={loadError} onRetry={reload} retrying={loading} /> : !data ? <div className="text-body-regular text-text-secondary">Loading…</div> : (
        <div className={cx(CARD, 'divide-y divide-separator-border')}>
          {people.map((p) => (
            <div key={p.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1 basis-56">
                <div className="truncate text-body-medium text-text-primary">{p.name}</div>
                <div className="truncate text-caption-1-regular text-text-secondary">{p.roleLabel}{p.jobTitle ? ` · ${p.jobTitle}` : ''} · {p.email}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-body-regular text-text-tertiary">₹</span>
                <input type="number" min="0" step="500" value={drafts[p.key] ?? p.salaryMonthly ?? ''} placeholder="per month"
                  aria-label={`${p.name}'s monthly salary`}
                  onChange={(e) => setDrafts({ ...drafts, [p.key]: e.target.value })}
                  className={cx(FIELD, 'w-32')} />
                <Button size="small" disabled={drafts[p.key] === undefined} onClick={() => save(p)}>{saved[p.key] ? 'Saved ✓' : 'Save'}</Button>
              </div>
            </div>
          ))}
          {!people.length && <div className="p-6 text-center text-body-regular text-text-secondary">Nobody here yet — HR adds people in People.</div>}
        </div>
      )}
    </KitPage>
  );
}
