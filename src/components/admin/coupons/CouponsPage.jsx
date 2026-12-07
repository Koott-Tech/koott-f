'use client';

import { useMemo, useRef, useState } from 'react';
import {
  RiAddLine,
  RiCoupon3Line,
  RiDeleteBinLine,
  RiEditLine,
  RiEyeLine,
  RiPauseCircleLine,
  RiPlayCircleLine,
  RiRefreshLine,
} from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  DetailDrawer,
  FilterPanel,
  FilterPanelButton,
  TypedConfirmModal,
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUndoable,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { CouponForm } from './CouponForms';
import {
  COUPONS_CACHE,
  COUPONS_EXPORT_URL,
  COUPONS_FILTER_CONFIG,
  COUPONS_SCHEMA,
  COUPONS_VIEWS_PAGE,
  COUPON_DRAWER_KEY,
  REDEMPTIONS_CACHE,
  clearCouponsCache,
  couponState,
  couponsApi,
  discountNotes,
  discountText,
  expiryText,
  fetchCoupons,
  fetchRedemptions,
  filterCoupons,
  findCoupon,
  formatMoney,
  formatWhen,
  redemptionClient,
  stateOf,
  usageText,
} from './couponsData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;

function StateChip({ c }) {
  const s = stateOf(couponState(c));
  return (
    <Chip variant="caption" color={s.color}>
      {s.label}
    </Chip>
  );
}

const COLUMNS = [
  textColumn('code', 'Code', {
    className: 'min-w-44',
    format: (v, c) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-mono text-body-medium text-text-primary">{v}</span>
        {c.description ? <span className="truncate text-caption-1-regular text-text-secondary">{c.description}</span> : null}
      </span>
    ),
  }),
  textColumn('discount_value', 'Discount', {
    className: 'min-w-36',
    format: (_v, c) => (
      <span className="flex min-w-0 flex-col">
        <span className="whitespace-nowrap">{discountText(c)}</span>
        {discountNotes(c).length ? <span className="text-caption-1-regular text-text-secondary">{discountNotes(c).join(' · ')}</span> : null}
      </span>
    ),
  }),
  textColumn('expires_at', 'Expires', {
    className: 'min-w-48',
    format: (v) => <span className={couponExpired(v) ? 'text-text-destructive' : undefined}>{expiryText(v)}</span>,
  }),
  textColumn('used_count', 'Used', {
    className: 'w-28 whitespace-nowrap',
    format: (_v, c) => (
      <span className="flex flex-col">
        <span className="tabular-nums">{usageText(c)}</span>
        {c.per_user_limit != null ? <span className="text-caption-1-regular text-text-secondary">{c.per_user_limit} per client</span> : null}
      </span>
    ),
  }),
  textColumn('is_active', 'Status', { className: 'w-36 whitespace-nowrap', format: (_v, c) => <StateChip c={c} /> }),
];

function couponExpired(iso) {
  return Boolean(iso) && new Date(iso).getTime() <= Date.now();
}

/** The newest 200 uses of a coupon (loaded when its drawer opens, only if it has been used). */
function Redemptions({ coupon }) {
  const used = Number(coupon?.used_count || 0) > 0;
  const data = useCachedLoad(REDEMPTIONS_CACHE, coupon?.id, () => fetchRedemptions(coupon.id), { enabled: Boolean(coupon?.id) && used });
  if (!used) return <p className="text-text-secondary">Not used yet.</p>;
  if (data.error) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-text-secondary">{data.error.message || 'Couldn’t load the uses.'}</p>
        <Button variant="secondary" size="small" onClick={data.reload}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data.hasLoaded) return <p className="text-text-secondary">Loading…</p>;
  const rows = data.data?.redemptions || [];
  if (!rows.length) return <p className="text-text-secondary">No uses found.</p>;
  return (
    <ul className="flex flex-col divide-y divide-border-table">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5">
          <span className="min-w-0 truncate text-text-primary">{redemptionClient(r)}</span>
          <span className="text-caption-1-medium text-text-secondary">
            {formatMoney(r.discount_amount)} off {formatMoney(r.original_amount)} · {formatWhen(r.redeemed_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CouponDrawer({ coupon: c, couponId, isOpen, onClose, isLoading, error, onRetry, onEdit, onToggle, onDelete }) {
  const used = Number(c?.used_count || 0) > 0;
  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      title={c ? c.code : undefined}
      aria-label={c ? undefined : 'Coupon'}
      subtitle={c ? [discountText(c), c.description].filter(Boolean).join(' · ') : undefined}
      chips={c ? [{ id: 'state', label: stateOf(couponState(c)).label, color: stateOf(couponState(c)).color }] : null}
      primaryAction={c ? { label: 'Edit', icon: RiEditLine, onPress: () => onEdit(c) } : undefined}
      secondaryActions={
        c
          ? [
              c.is_active
                ? { id: 'toggle', label: 'Deactivate', icon: RiPauseCircleLine, onPress: () => onToggle(c) }
                : { id: 'toggle', label: 'Activate', icon: RiPlayCircleLine, onPress: () => onToggle(c) },
            ]
          : []
      }
      menuActions={c && !used ? [{ id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onPress: () => onDelete(c) }] : []}
      sections={
        c
          ? [
              {
                id: 'details',
                title: 'Details',
                content: (
                  <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2">
                    <dt className="text-text-secondary">Discount</dt>
                    <dd>
                      {discountText(c)}
                      {discountNotes(c).length ? <span className="block text-caption-1-regular text-text-secondary">{discountNotes(c).join(' · ')}</span> : null}
                    </dd>
                    <dt className="text-text-secondary">Expires</dt>
                    <dd>{expiryText(c.expires_at)}</dd>
                    <dt className="text-text-secondary">Used</dt>
                    <dd>
                      {usageText(c)}
                      {c.max_redemptions == null ? ' (no total cap)' : ''}
                    </dd>
                    <dt className="text-text-secondary">Per client</dt>
                    <dd>{c.per_user_limit != null ? c.per_user_limit : muted('No limit')}</dd>
                    <dt className="text-text-secondary">Description</dt>
                    <dd className="min-w-0 break-words">{c.description || muted('None')}</dd>
                    <dt className="text-text-secondary">Created</dt>
                    <dd>{c.created_at ? formatWhen(c.created_at) : muted('N/A')}</dd>
                  </dl>
                ),
              },
              { id: 'uses', title: 'Uses', content: <Redemptions coupon={c} /> },
              used
                ? { id: 'note', title: null, content: <p className="text-text-secondary">A used coupon can’t be deleted (its discount is on real payments). Deactivate it instead.</p> }
                : null,
            ].filter(Boolean)
          : []
      }
      size="md"
      isLoading={!c && isLoading}
      error={!c && !isLoading && couponId ? error || 'This coupon isn’t on the list. It may have been deleted.' : null}
      onRetry={onRetry}
    />
  );
}

/**
 * CouponsPage: /admin/coupons (admin redesign Phase 5; was the inline
 * app/admin/coupons/page.js). Every coupon from GET /coupons/admin (one
 * request, kept 30 s), filtered in the browser by status, type and the
 * search. The drawer (`?coupon=<id>`; `?open=` becomes `?coupon=`) shows the
 * rules and the uses. New and Edit are form drawers. Activate / Deactivate
 * runs at once with Undo (the same toggle again); Delete (unused coupons
 * only; the server refuses a used one) asks for the code typed. CSV: every
 * coupon. PARITY.md maps the old page. Must sit inside <Suspense>; wraps
 * itself in its own BoardRoot.
 */
export default function CouponsPage() {
  return (
    <BoardRoot>
      <CouponsBody />
    </BoardRoot>
  );
}

function CouponsBody() {
  const f = useUrlFilters(COUPONS_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(COUPON_DRAWER_KEY);
  useOpenParam(COUPON_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...COUPONS_CACHE, fetchCoupons);
  const all = data.data?.coupons;
  const rows = useMemo(() => filterCoupons(all, f.params), [all, f.params]);
  const coupon = findCoupon(all, drawer.id);
  const { setData } = data;

  const patch = (id, change) =>
    setData((d) => (d ? { ...d, coupons: d.coupons.map((c) => (String(c.id) === String(id) ? { ...c, ...change } : c)) } : d));

  // Activate / Deactivate: the toggle flips it, so Undo is the same call again.
  const toggle = useUndoable(
    (c) => couponsApi.toggle(c.id),
    (_result, c) => couponsApi.toggle(c.id),
    {
      message: (_r, c) => `${c.code} is ${c.is_active ? 'deactivated' : 'active again'}.`,
      apply: (c) => patch(c.id, { is_active: !c.is_active }),
      rollback: (c) => patch(c.id, { is_active: c.is_active }),
      errorMessage: 'Couldn’t change the coupon. Nothing was changed.',
      undoneMessage: 'Put back.',
    },
  );
  const runToggle = (c) => toggle(findCoupon(all, c.id) || c);

  const [form, setForm] = useState(null); // { coupon: null | coupon }
  const [deleting, setDeleting] = useState(null);

  const remove = async () => {
    const c = deleting;
    try {
      await couponsApi.remove(c.id);
      if (String(drawer.id) === String(c.id)) drawer.close();
      setData((d) => (d ? { ...d, coupons: d.coupons.filter((x) => String(x.id) !== String(c.id)) } : d));
      toast.success(`${c.code} is deleted.`);
    } catch (err) {
      // 409: it has been used since the list loaded.
      toast.error(err?.message || 'Couldn’t delete the coupon.');
      if (err?.status === 409) data.reload();
    }
    setDeleting(null);
  };

  const filtered = f.activeCount || typed;
  const clearAll = () => {
    f.reset();
    setTyped('');
  };

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Discount coupons</h1>
            <p className="text-body-regular text-text-secondary">
              Codes with a percentage or flat discount, an expiry and limits on use. Usage comes from real redemptions; every rule is checked again when a client pays.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <Button size="small" leadingIcon={RiAddLine} onClick={() => setForm({ coupon: null })}>
              New coupon
            </Button>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the coupons.'}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={COUPONS_FILTER_CONFIG} filters={f} page={COUPONS_VIEWS_PAGE} />
          <AdminTable
            aria-label="Coupons"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={COLUMNS}
            rowLabel={(c) => c.code}
            onRowClick={(c) => drawer.open(c.id)}
            primaryAction={(c) => ({ label: 'Edit', variant: 'secondary', onAction: () => setForm({ coupon: c }) })}
            rowActions={(c) =>
              [
                { id: 'open', label: 'Details', icon: RiEyeLine, onAction: () => drawer.open(c.id) },
                { id: 'edit', label: 'Edit', icon: RiEditLine, onAction: () => setForm({ coupon: c }) },
                c.is_active
                  ? { id: 'toggle', label: 'Deactivate', icon: RiPauseCircleLine, onAction: () => runToggle(c) }
                  : { id: 'toggle', label: 'Activate', icon: RiPlayCircleLine, onAction: () => runToggle(c) },
                Number(c.used_count || 0) > 0
                  ? null
                  : { id: 'delete', label: 'Delete…', icon: RiDeleteBinLine, isDanger: true, onAction: () => setDeleting(c) },
              ].filter(Boolean)
            }
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search coupons" placeholder="Code or description" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={COUPONS_FILTER_CONFIG} filters={f} page={COUPONS_VIEWS_PAGE} />}
            exportUrl={COUPONS_EXPORT_URL}
            exportFileName="coupons.csv"
            noun="coupons"
            emptyIcon={RiCoupon3Line}
            emptyMessage={filtered ? 'No coupons match these filters.' : 'No coupons yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : 'New coupon'}
            onEmptyAction={filtered ? clearAll : () => setForm({ coupon: null })}
          />
        </div>
      </div>

      <CouponDrawer
        coupon={coupon}
        couponId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={data.isLoading && !data.hasLoaded}
        error={data.error}
        onRetry={data.reload}
        onEdit={(c) => setForm({ coupon: c })}
        onToggle={runToggle}
        onDelete={setDeleting}
      />

      <CouponForm
        isOpen={Boolean(form)}
        coupon={form?.coupon || null}
        onClose={() => setForm(null)}
        onSaved={(res) => {
          const saved = res?.coupon;
          const editing = form?.coupon;
          clearCouponsCache();
          if (saved && editing) {
            setData((d) => (d ? { ...d, coupons: d.coupons.map((c) => (String(c.id) === String(saved.id) ? { ...saved, used_count: c.used_count } : c)) } : d));
          } else if (saved) {
            setData((d) => (d ? { ...d, coupons: [{ ...saved, used_count: 0 }, ...d.coupons] } : d));
          } else {
            data.reload();
          }
          toast.success(editing ? `${saved?.code || editing.code} saved.` : `${saved?.code || 'Coupon'} created.`);
        }}
      />

      <TypedConfirmModal
        isOpen={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Delete coupon"
        description={deleting ? `Delete ${deleting.code}? Clients can no longer use it, and this can’t be undone. To keep its history, deactivate it instead.` : undefined}
        expectedText={deleting?.code || ''}
        inputLabel={deleting ? `Type “${deleting.code}” to confirm` : undefined}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        onConfirm={remove}
      />
    </>
  );
}
