'use client';

import { useMemo, useState } from 'react';
import { RiCalendarEventLine, RiEyeLine, RiFileUserLine, RiRefreshLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  selectColumn,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useInfiniteList,
  useOpenParam,
  useUndoable,
  useUrlFilters,
} from '@/components/admin/kit';
import { applicationsApi } from '@/lib/api/staff';
import { ApplicationDrawer, InterviewForm } from './ApplicationParts';
import {
  APPLICATIONS_SCHEMA,
  APPLICATIONS_VIEWS_PAGE,
  APPLICATION_DRAWER_KEY,
  CAREERS_CACHE,
  PAGE_SIZE,
  RECENT_CACHE,
  STAGES,
  apiParams,
  applicationsFilterConfig,
  exportUrlFor,
  fetchApplicationsPage,
  fetchCareers,
  fetchRecentApplications,
  findApplication,
  formatDay,
  formatWhen,
  stageOf,
  upcomingInterviews,
} from './applicationsData';

const muted = (text) => <span className="text-text-tertiary">{text}</span>;
const STAGE_OPTIONS = STAGES.map((s) => ({ id: s.value, label: s.label }));

const setStage = (a, stage) => applicationsApi.update(a.id, { stage });
// Undo puts the previous stage back through the same call. (Moving off
// Applied also closed the "Review the application" task; that stays done.)
const revertStage = (_result, a, _stage, previous) => applicationsApi.update(a.id, { stage: previous });

function columns(setStage, revertStage) {
  return [
    textColumn('name', 'Applicant', {
      className: 'min-w-52',
      format: (v, a) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">{a.email}</span>
        </span>
      ),
    }),
    textColumn('career_title', 'Job', { className: 'min-w-40', format: (v) => v || muted('Job') }),
    selectColumn({
      key: 'stage',
      header: 'Stage',
      options: STAGE_OPTIONS,
      onChange: setStage,
      inverse: revertStage,
      message: (a, value) => `${a.name}: ${stageOf(value).label}`,
      className: 'w-40',
    }),
    textColumn('interview_at', 'Interview', {
      className: 'min-w-40',
      format: (v, a) =>
        v ? (
          <span className="flex min-w-0 flex-col">
            <span className="whitespace-nowrap">{formatWhen(v)}</span>
            {a.interviewer ? <span className="truncate text-caption-1-regular text-text-secondary">{a.interviewer}</span> : null}
          </span>
        ) : (
          muted('—')
        ),
    }),
    textColumn('created_at', 'Applied', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  ];
}

/** The old page's "Upcoming interviews" card, from the applications loaded. */
function UpcomingInterviews({ rows, onOpen }) {
  const list = upcomingInterviews(rows);
  if (!list.length) return null;
  return (
    <section aria-labelledby="upcoming-interviews" className="flex min-w-0 flex-col gap-2 rounded-xl border border-border-button-default p-3">
      <h2 id="upcoming-interviews" className="flex items-center gap-2 text-body-medium text-text-primary">
        <RiCalendarEventLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
        Upcoming interviews
      </h2>
      <ul className="flex flex-col divide-y divide-border-table">
        {list.map((a) => (
          <li key={a.id}>
            <button
              type="button"
              onClick={() => onOpen(a.id)}
              className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-0.5 rounded-lg px-1 py-1.5 text-left hover:bg-background-primary-hover"
            >
              <span className="min-w-0 truncate text-body-regular text-text-primary">
                {a.name} <span className="text-text-secondary">· {a.career_title || 'Job'}</span>
              </span>
              <span className="shrink-0 text-caption-1-medium text-text-secondary">
                {formatWhen(a.interview_at)}
                {a.interviewer ? ` · ${a.interviewer}` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * ApplicationsPage: /admin/applications and /hr/applications (admin
 * redesign Phase 5; was components/hr/ApplicationsPage.jsx). Job
 * applications from GET /careers/admin/applications, paged (50 a page,
 * more on scroll) with the stage and job filters sent to the server, so the
 * CSV matches the table. The stage is edited in the table or the drawer,
 * each change with Undo (the same update call with the previous stage).
 * The drawer (`?application=<id>`; `?open=` becomes `?application=`) has
 * contact, links, the cover note and the interview; "Interview and notes"
 * is a form drawer. PARITY.md maps the old page. Must sit inside
 * <Suspense>; wraps itself in its own BoardRoot.
 */
export default function ApplicationsPage() {
  return (
    <BoardRoot>
      <ApplicationsBody />
    </BoardRoot>
  );
}

function ApplicationsBody() {
  const f = useUrlFilters(APPLICATIONS_SCHEMA);
  const drawer = useDrawerParam(APPLICATION_DRAWER_KEY);
  useOpenParam(APPLICATION_DRAWER_KEY, drawer.open);

  const params = useMemo(() => apiParams(f.params), [f.params]);
  const list = useInfiniteList({ params, pageSize: PAGE_SIZE, fetchPage: fetchApplicationsPage });
  const careers = useCachedLoad(...CAREERS_CACHE, fetchCareers);
  const config = useMemo(() => applicationsFilterConfig({ careers: careers.data?.careers, rows: list.rows }), [careers.data, list.rows]);

  // A drawer opened on an application that isn't on the pages loaded so far
  // (a link, ⌘K) looks in the newest 500 once.
  const onScreen = findApplication(list.rows, drawer.id);
  const listSettled = !list.isLoading;
  const lookUp = Boolean(drawer.id && !onScreen);
  const recent = useCachedLoad(...RECENT_CACHE, fetchRecentApplications, { enabled: lookUp && listSettled });
  const application = onScreen || findApplication(recent.data?.applications, drawer.id);

  const { setRows } = list;
  const { setData: setRecent } = recent;
  const replace = (a) => {
    setRows((rs) => rs.map((r) => (String(r.id) === String(a.id) ? a : r)));
    setRecent((d) => (d ? { ...d, applications: d.applications.map((r) => (String(r.id) === String(a.id) ? a : r)) } : d));
  };
  const patchStage = (a, stage) => replace({ ...(findApplication(list.rows, a.id) || findApplication(recent.data?.applications, a.id) || a), stage });

  const [pendingStage, setPendingStage] = useState(null);
  const runStage = useUndoable(
    (a, stage) => setStage(a, stage),
    (result, a, stage, previous) => revertStage(result, a, stage, previous),
    {
      message: (_r, a, stage) => `${a.name}: ${stageOf(stage).label}`,
      apply: (a, stage) => patchStage(a, stage),
      rollback: (a, _stage, previous) => patchStage(a, previous),
      errorMessage: 'Couldn’t move the application. Nothing was changed.',
      undoneMessage: 'Stage put back.',
    },
  );
  const moveStage = async (a, stage) => {
    setPendingStage(stage);
    await runStage(a, stage, a.stage);
    setPendingStage(null);
  };

  const cols = useMemo(() => columns(setStage, revertStage), []);

  const [editing, setEditing] = useState(null);
  const filtered = f.activeCount > 0;

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Job applications</h1>
            <p className="text-body-regular text-text-secondary">
              Applications from the careers pages, moved through Applied → Interview → Offer → Hired or Rejected. Each new one is also a “Review
              the application” task for HR.
            </p>
          </div>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={list.reload} disabled={list.isLoading}>
            Refresh
          </Button>
        </header>

        <UpcomingInterviews rows={list.rows} onOpen={drawer.open} />

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={config} filters={f} page={APPLICATIONS_VIEWS_PAGE} />
          <AdminTable
            aria-label="Job applications"
            className="min-w-0 flex-1"
            list={list}
            columns={cols}
            rowLabel={(a) => a.name}
            onRowClick={(a) => drawer.open(a.id)}
            rowActions={(a) => [
              { id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(a.id) },
              { id: 'interview', label: 'Interview and notes', icon: RiCalendarEventLine, onAction: () => setEditing(a) },
            ]}
            toolbar={<FilterPanelButton config={config} filters={f} page={APPLICATIONS_VIEWS_PAGE} />}
            exportUrl={exportUrlFor(f.params)}
            exportFileName="job-applications.csv"
            noun="applications"
            emptyIcon={RiFileUserLine}
            emptyMessage={filtered ? 'No applications match these filters.' : 'No applications yet.'}
            emptyActionLabel={filtered ? 'Clear filters' : undefined}
            onEmptyAction={filtered ? () => f.reset() : undefined}
          />
        </div>
      </div>

      <ApplicationDrawer
        application={application}
        applicationId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={!application && (list.isLoading || (lookUp && !recent.hasLoaded && !recent.error))}
        error={recent.error}
        onRetry={recent.reload}
        onSetStage={moveStage}
        pendingStage={pendingStage}
        onEditInterview={setEditing}
      />

      <InterviewForm
        application={editing}
        onClose={() => setEditing(null)}
        onSaved={(res) => {
          if (res?.application) replace(res.application);
          else list.reload();
          toast.success(res?.application?.interview_at && res.application.interview_at !== editing?.interview_at ? 'Saved. The interview is on HR’s calendar.' : 'Saved.');
        }}
      />
    </>
  );
}
