'use client';

import { useCallback, useState } from 'react';
import { RiAlarmWarningLine, RiCheckboxCircleLine, RiCloseCircleLine, RiEyeLine, RiRefreshLine, RiUserHeartLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useInfiniteList,
  useOpenParam,
  useUrlFilters,
} from '@/components/admin/kit';
import { safetyApi } from '@/lib/api/staff';
import { AlertDrawer, CloseAlertForm, LeadForm } from './SafetyParts';
import {
  ALERT_DRAWER_KEY,
  LEAD_CACHE,
  PAGE_SIZE,
  RECENT_CACHE,
  SAFETY_FILTER_CONFIG,
  SAFETY_SCHEMA,
  SAFETY_VIEWS_PAGE,
  alertActions,
  alertTitle,
  exportUrlFor,
  fetchAlertsPage,
  fetchLead,
  fetchRecentAlerts,
  findAlert,
  formatWhen,
  mergeAlert,
  statusOf,
} from './safetyData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;

const COLUMNS = [
  textColumn('created_at', 'Raised', { className: 'w-36 whitespace-nowrap', format: (v) => formatWhen(v) || muted('—') }),
  textColumn('raisedBy', 'Raised by', {
    className: 'min-w-44',
    format: (v, a) => (
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body-medium text-text-primary">{v || 'Unknown'}</span>
        {a.client_ref ? <span className="truncate text-caption-1-regular text-text-secondary">Client {a.client_ref}</span> : null}
      </span>
    ),
  }),
  textColumn('summary', 'Concern', {
    className: 'min-w-64 max-w-md',
    format: (v, a) => (
      <span className="flex min-w-0 flex-col">
        <span className="line-clamp-2 break-words">{v}</span>
        {a.contact_now ? <span className="truncate text-caption-1-regular text-text-secondary">Reach them on {a.contact_now}</span> : null}
      </span>
    ),
  }),
  textColumn('status', 'Status', {
    className: 'w-36',
    format: (v) => (
      <Chip variant="caption" color={statusOf(v).color}>
        {statusOf(v).label}
      </Chip>
    ),
  }),
];

/** Who the clinical lead is, and Change for admins (the old page's card). */
function ClinicalLead({ load, canEdit, onEdit }) {
  const lead = load.data?.lead;
  let text;
  if (!load.hasLoaded) {
    text = load.error ? <span className="text-text-error-primary">{load.error.message || 'Couldn’t load the clinical lead.'}</span> : 'Loading…';
  } else if (lead) {
    text = (
      <>
        Alerts are emailed to <strong className="text-text-primary">{lead.name || lead.email}</strong>
        {lead.backupEmail ? <> and {lead.backupEmail}</> : null}
        {lead.phone ? <> · WhatsApp {lead.phone}</> : null}.
      </>
    );
  } else {
    text = <span className="text-body-medium text-text-error-primary">Not set: alerts go only to the Koott admin address until you pick someone.</span>;
  }
  return (
    <section
      aria-labelledby="clinical-lead"
      className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-border-button-default p-3"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 id="clinical-lead" className="flex items-center gap-2 text-body-medium text-text-primary">
          <RiUserHeartLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
          Clinical lead
        </h2>
        <p className="min-w-0 break-words text-body-regular text-text-secondary">{text}</p>
      </div>
      {canEdit ? (
        <Button variant="secondary" size="small" onClick={onEdit} disabled={!load.hasLoaded && !load.error}>
          {lead ? 'Change' : 'Pick the clinical lead'}
        </Button>
      ) : load.error && !load.hasLoaded ? (
        <Button variant="secondary" size="small" onClick={load.reload}>
          Retry
        </Button>
      ) : null}
    </section>
  );
}

/**
 * SafetyPage: /admin/safety (admin redesign Phase 5; was
 * components/safety/SafetyAdminPage.jsx). The clinical lead card (Change
 * opens a form drawer), then every safety alert from GET /safety/alerts,
 * paged (50 a page, more on scroll) with the status filter sent to the
 * server, so the CSV matches the table. Acknowledge is one click; Close
 * alert asks for an optional closing note in a form drawer. Status only
 * moves forward, so there is no Undo. People who can't act (canAct false)
 * see the alerts read-only. The drawer is `?alert=<id>` (`?open=` becomes
 * `?alert=`). PARITY.md maps the old page. Must sit inside <Suspense>;
 * wraps itself in its own BoardRoot.
 */
export default function SafetyPage() {
  return (
    <BoardRoot>
      <SafetyBody />
    </BoardRoot>
  );
}

function SafetyBody() {
  const f = useUrlFilters(SAFETY_SCHEMA);
  const drawer = useDrawerParam(ALERT_DRAWER_KEY);
  useOpenParam(ALERT_DRAWER_KEY, drawer.open);

  // canAct comes with every page of the list.
  const [canAct, setCanAct] = useState(false);
  const fetchPage = useCallback(async (args) => {
    const page = await fetchAlertsPage(args);
    setCanAct(page.canAct);
    return page;
  }, []);

  // The URL filters as they are (fetchAlertsPage turns them into the query).
  const list = useInfiniteList({ params: f.params, pageSize: PAGE_SIZE, fetchPage });
  const lead = useCachedLoad(...LEAD_CACHE, fetchLead);

  // A drawer opened on an alert that isn't on the pages loaded so far (a
  // link, ⌘K) looks in the newest 200 once.
  const onScreen = findAlert(list.rows, drawer.id);
  const lookUp = Boolean(drawer.id && !onScreen);
  const recent = useCachedLoad(...RECENT_CACHE, fetchRecentAlerts, { enabled: lookUp && !list.isLoading });
  const alert = onScreen || findAlert(recent.data?.alerts, drawer.id);
  const mayAct = canAct || Boolean(recent.data?.canAct);

  const { setRows } = list;
  const { setData: setRecent } = recent;
  const replace = (updated) => {
    const same = (r) => String(r.id) === String(updated.id);
    setRows((rs) => rs.map((r) => (same(r) ? mergeAlert(r, updated) : r)));
    setRecent((d) => (d ? { ...d, alerts: d.alerts.map((r) => (same(r) ? mergeAlert(r, updated) : r)) } : d));
  };

  const [pendingId, setPendingId] = useState(null);
  const acknowledge = async (a) => {
    setPendingId(a.id);
    try {
      const res = await safetyApi.update(a.id, { status: 'acknowledged' });
      if (res?.alert) replace(res.alert);
      else list.reload();
      toast.success(`Acknowledged. ${a.raisedBy || 'They'} will see that you have it.`);
    } catch (e) {
      toast.error(e?.message || 'Couldn’t acknowledge the alert.');
      if (e?.status === 409) list.reload();
    } finally {
      setPendingId(null);
    }
  };

  const [closing, setClosing] = useState(null);
  const [editingLead, setEditingLead] = useState(false);
  const filtered = f.activeCount > 0;

  const rowActions = (a) => {
    const { canAcknowledge, canClose } = alertActions(a, canAct);
    return [
      { id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(a.id) },
      canAcknowledge ? { id: 'ack', label: 'Acknowledge', icon: RiCheckboxCircleLine, onAction: () => acknowledge(a) } : null,
      canClose ? { id: 'close', label: 'Close alert…', icon: RiCloseCircleLine, onAction: () => setClosing(a) } : null,
    ].filter(Boolean);
  };

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Safety alerts</h1>
            <p className="text-body-regular text-text-secondary">
              Urgent safety concerns raised by therapists and staff. Acknowledge one so they know you have it; close it with a note on what was done.
            </p>
          </div>
          <Button
            variant="secondary"
            size="small"
            leadingIcon={RiRefreshLine}
            onClick={() => {
              list.reload();
              lead.reload();
            }}
            disabled={list.isLoading}
          >
            Refresh
          </Button>
        </header>

        <ClinicalLead load={lead} canEdit={canAct} onEdit={() => setEditingLead(true)} />

        {list.rows.length && !canAct ? (
          <p className="rounded-xl bg-background-secondary-default px-3 py-2 text-body-regular text-text-secondary">
            Read-only: only the clinical lead or an admin can acknowledge or close alerts.
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={SAFETY_FILTER_CONFIG} filters={f} page={SAFETY_VIEWS_PAGE} />
          <AdminTable
            aria-label="Safety alerts"
            className="min-w-0 flex-1"
            list={list}
            columns={COLUMNS}
            rowLabel={alertTitle}
            onRowClick={(a) => drawer.open(a.id)}
            primaryAction={(a) =>
              alertActions(a, canAct).canAcknowledge
                ? { label: 'Acknowledge', isDisabled: pendingId === a.id, onAction: () => acknowledge(a) }
                : null
            }
            rowActions={rowActions}
            toolbar={<FilterPanelButton config={SAFETY_FILTER_CONFIG} filters={f} page={SAFETY_VIEWS_PAGE} />}
            exportUrl={exportUrlFor(f.params)}
            exportFileName="safety-alerts.csv"
            noun="alerts"
            emptyIcon={RiAlarmWarningLine}
            emptyMessage={filtered ? 'No alerts match these filters.' : 'No safety alerts.'}
            emptyActionLabel={filtered ? 'Clear filters' : undefined}
            onEmptyAction={filtered ? () => f.reset() : undefined}
          />
        </div>
      </div>

      <AlertDrawer
        alert={alert}
        alertId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={!alert && (list.isLoading || (lookUp && !recent.hasLoaded && !recent.error))}
        error={recent.error}
        onRetry={recent.reload}
        canAct={mayAct}
        onAcknowledge={acknowledge}
        onCloseAlert={setClosing}
        isPending={Boolean(alert) && pendingId === alert.id}
      />

      <CloseAlertForm
        alert={closing}
        onClose={() => setClosing(null)}
        onSaved={(res) => {
          if (res?.alert) replace(res.alert);
          else list.reload();
          toast.success('Alert closed.');
        }}
      />

      <LeadForm
        isOpen={editingLead}
        lead={lead.data?.lead}
        onClose={() => setEditingLead(false)}
        onSaved={() => {
          lead.reload();
          toast.success('Clinical lead saved.');
        }}
      />
    </>
  );
}
