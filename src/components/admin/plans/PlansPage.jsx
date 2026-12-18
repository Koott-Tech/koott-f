'use client';

import { useMemo, useState } from 'react';
import {
  RiAddLine, RiArrowDownLine, RiArrowGoBackLine, RiArrowUpLine, RiArchiveLine, RiEditLine, RiPriceTag3Line, RiRefreshLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import { AdminTable, staticList, textColumn, useCachedLoad, useUndoable } from '@/components/admin/kit';
import { PlanForm } from './PlanForm';
import {
  PLANS_CACHE, TYPES_CACHE, clearPlansCache, daysText, fetchPlans, fetchTherapistTypes, inOrder, moveSteps, plansApi, rupees, saleState, statusOf,
} from './plansData';

const none = <span className="text-text-tertiary">—</span>;

function StatusChip({ plan }) {
  const s = statusOf(plan.status);
  return (
    <Chip variant="caption" color={s.color}>
      {s.label}
    </Chip>
  );
}

function SaleChip({ plan }) {
  const s = saleState(plan);
  if (!s) return none;
  return (
    <Chip variant="caption" color={s.color}>
      {s.label}
    </Chip>
  );
}

const COLUMNS = [
  textColumn('name', 'Plan', {
    className: 'min-w-48',
    format: (v, p) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-medium text-text-primary">{v}</span>
        <span className="truncate font-mono text-caption-1-regular text-text-secondary">{p.slug}</span>
      </span>
    ),
  }),
  textColumn('price', 'Price', {
    className: 'w-32 whitespace-nowrap',
    format: (v, p) => {
      const price = rupees(v);
      if (!price) return none;
      return (
        <span className="flex flex-col">
          <span className="tabular-nums">{price}</span>
          {p.unit ? <span className="text-caption-1-regular text-text-secondary">{p.unit}</span> : null}
        </span>
      );
    },
  }),
  textColumn('session_count', 'Sessions', { className: 'w-24 whitespace-nowrap', format: (v) => (v ? <span className="tabular-nums">{v}</span> : none) }),
  textColumn('validity_days', 'Validity', { className: 'w-28 whitespace-nowrap', format: (v) => daysText(v) || none }),
  textColumn('status', 'Status', { className: 'w-28 whitespace-nowrap', format: (_v, p) => <StatusChip plan={p} /> }),
  textColumn('buyable', 'Buyable', { className: 'min-w-44', format: (_v, p) => <SaleChip plan={p} /> }),
];

/**
 * PlansPage: /admin/plans (story 8.1). Every plan from GET /admin/plans (one
 * request, kept 30 s), in the Pricing page's order, with its status and what
 * koott-b says it still lacks before it can be sold. New and Edit are form
 * drawers (PlanForm; a price change asks first). Move up / down swaps the two
 * plans' order (two PUTs). Retire runs at once with Undo (the status it had);
 * Restore puts a retired plan back as a draft. A plan is never deleted. The
 * therapist types come from GET /admin/tags once, when a form first opens.
 * Wraps itself in its own BoardRoot.
 */
export default function PlansPage() {
  return (
    <BoardRoot>
      <PlansBody />
    </BoardRoot>
  );
}

function PlansBody() {
  const data = useCachedLoad(...PLANS_CACHE, fetchPlans);
  const plans = useMemo(() => inOrder(data.data?.plans), [data.data]);
  const { setData } = data;
  const [form, setForm] = useState(null); // { plan: null | plan }
  const [moving, setMoving] = useState(false);
  // The therapist types: asked for once, when a form first opens.
  const [typesWanted, setTypesWanted] = useState(false);
  const openForm = (plan) => {
    setTypesWanted(true);
    setForm({ plan });
  };
  const types = useCachedLoad(...TYPES_CACHE, fetchTherapistTypes, { enabled: typesWanted });

  const put = (saved) => setData((d) => (d ? { ...d, plans: d.plans.map((p) => (p.id === saved.id ? saved : p)) } : d));
  const patch = (id, change) => setData((d) => (d ? { ...d, plans: d.plans.map((p) => (p.id === id ? { ...p, ...change } : p)) } : d));

  // Retire: at once, with Undo putting back the status it had.
  const retire = useUndoable(
    (p) => plansApi.retire(p.id),
    (_r, p) => plansApi.update(p.id, { status: p.status }),
    {
      message: (_r, p) => `${p.name} is retired.`,
      apply: (p) => patch(p.id, { status: 'retired', buyable: false }),
      rollback: (p) => put(p),
      errorMessage: 'Couldn’t retire the plan. Nothing was changed.',
      undoneMessage: 'Put back.',
    },
  );

  const runRetire = async (p) => {
    const r = await retire(p);
    if (r?.ok && r.result?.plan) put(r.result.plan);
    clearPlansCache();
  };

  const restore = async (p) => {
    try {
      const r = await plansApi.update(p.id, { status: 'draft' });
      if (r?.plan) put(r.plan);
      clearPlansCache();
      toast.success(`${p.name} is back as a draft.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t restore the plan.');
    }
  };

  const move = async (p, direction) => {
    const steps = moveSteps(plans, p, direction);
    if (!steps || moving) return;
    setMoving(true);
    try {
      for (const [id, sortOrder] of steps) {
        const r = await plansApi.update(id, { sort_order: sortOrder });
        if (r?.plan) put(r.plan);
      }
      clearPlansCache();
      toast.success(`${p.name} moved ${direction < 0 ? 'up' : 'down'}.`);
    } catch (err) {
      toast.error(err?.message || 'Couldn’t move the plan.');
      data.reload();
    } finally {
      setMoving(false);
    }
  };

  const typeRows = types.data?.types || [];

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Plans</h1>
            <p className="text-body-regular text-text-secondary">
              The plans on the Pricing page, in its order. Only plans on sale are shown there. A plan is never deleted: retire it instead.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={() => openForm(null)}>
              New plan
            </Button>
          </div>
        </header>

        {data.error ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Could not load plans. Please try again.'}
          </p>
        ) : null}

        <AdminTable
          aria-label="Plans"
          className="min-w-0"
          list={staticList({ rows: plans, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
          columns={COLUMNS}
          rowLabel={(p) => p.name}
          onRowClick={(p) => openForm(p)}
          primaryAction={(p) => ({ label: 'Edit', variant: 'secondary', onAction: () => openForm(p) })}
          rowActions={(p) => {
            const i = plans.findIndex((x) => x.id === p.id);
            return [
              { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => openForm(p) },
              i > 0 ? { id: 'up', label: 'Move up', icon: RiArrowUpLine, onAction: () => move(p, -1) } : null,
              i < plans.length - 1 ? { id: 'down', label: 'Move down', icon: RiArrowDownLine, onAction: () => move(p, 1) } : null,
              p.status === 'retired'
                ? { id: 'restore', label: 'Restore', icon: RiArrowGoBackLine, onAction: () => restore(p) }
                : { id: 'retire', label: 'Retire', icon: RiArchiveLine, onAction: () => runRetire(p) },
            ].filter(Boolean);
          }}
          noun="plans"
          emptyIcon={RiPriceTag3Line}
          emptyMessage="No plans yet."
          emptyActionLabel="New plan"
          onEmptyAction={() => openForm(null)}
        />
      </div>

      <PlanForm
        isOpen={Boolean(form)}
        plan={form?.plan || null}
        types={typeRows}
        typesError={types.error ? types.error.message || 'Couldn’t load the therapist types.' : null}
        onClose={() => setForm(null)}
        onSaved={(res) => {
          const saved = res?.plan;
          const editing = form?.plan;
          clearPlansCache();
          if (saved && editing) put(saved);
          else if (saved) setData((d) => (d ? { ...d, plans: [...d.plans, saved] } : d));
          else data.reload();
          toast.success(editing ? `${saved?.name || editing.name} saved.` : `${saved?.name || 'Plan'} created.`);
        }}
      />
    </>
  );
}
