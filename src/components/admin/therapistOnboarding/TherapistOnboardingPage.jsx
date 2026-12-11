'use client';

import { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RiCalendarCheckLine, RiExternalLinkLine, RiEyeLine, RiListCheck3, RiMailSendLine, RiRefreshLine, RiUserAddLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';
import { Button, ButtonLink } from '@/components/board/base/buttons/button';
import { ProgressTrack } from '@/components/board/base/progress/progress';
import { SearchField } from '@/components/board/base/search-field/search-field';
import { toast } from '@/components/board/base/toast/toast';
import BoardRoot from '@/components/admin/BoardRoot';
import {
  AdminTable,
  FilterPanel,
  FilterPanelButton,
  staticList,
  textColumn,
  useCachedLoad,
  useDrawerParam,
  useOpenParam,
  useUrlFilters,
  useUrlSearch,
} from '@/components/admin/kit';
import { tasksApi } from '@/lib/api/staff';
import OnboardingDrawer from './OnboardingDrawer';
import {
  ONBOARDING_CACHE,
  ONBOARDING_DRAWER_KEY,
  ONBOARDING_ENDPOINT,
  ONBOARDING_FILTERS,
  ONBOARDING_SCHEMA,
  ONBOARDING_VIEWS_PAGE,
  calendarTask,
  checklistTask,
  fetchOnboarding,
  filterOnboarding,
  firstName,
  formatDay,
  isComplete,
  missingSteps,
} from './onboardingData';

const same = (a, b) => String(a) === String(b);
const muted = (text) => <span className="text-text-tertiary">{text}</span>;

function columns() {
  return [
    textColumn('name', 'Therapist', {
      className: 'min-w-56',
      format: (v, t) => (
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-body-medium text-text-primary">{v}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">{[t.designation || 'Therapist', t.email].filter(Boolean).join(' · ')}</span>
        </span>
      ),
    }),
    textColumn('done', 'Progress', {
      className: 'w-40',
      format: (_v, t) => (
        <span className="flex items-center gap-2">
          <Chip variant="caption" color={isComplete(t) ? 'lime' : 'yellow'} className="tabular-nums">
            {t.done}/{t.total}
          </Chip>
          <ProgressTrack percentage={t.total ? (t.done / t.total) * 100 : 0} size="sm" className={isComplete(t) ? 'text-status-lime-text' : undefined} />
        </span>
      ),
    }),
    textColumn('steps', 'Still to do', {
      className: 'min-w-60',
      format: (_v, t) => {
        const open = missingSteps(t);
        return open.length ? <span className="line-clamp-2 text-text-secondary">{open.map((s) => s.label).join(' · ')}</span> : muted('Nothing: all done');
      },
    }),
    textColumn('createdAt', 'Added', { className: 'w-32 whitespace-nowrap', format: (v) => formatDay(v) || muted('—') }),
  ];
}

/**
 * TherapistOnboardingPage: /admin/therapist-onboarding and /hr/onboarding
 * (admin redesign Phase 5; was components/hr/TherapistOnboardingPage.jsx).
 * Every active therapist's onboarding steps from
 * GET /api/people/therapist-onboarding (one request, the whole list; the
 * filters run in the browser), the filter panel with saved views, and the
 * drawer (`?onboarding=<id>`; `?open=` becomes `?onboarding=`) with each
 * missing step's link, "Ask to connect" for the calendar and "Send
 * checklist". There is nothing to create or edit here: therapists are added
 * and edited on the Therapists page. PARITY.md maps the old page.
 *
 * base: '/admin' or '/hr', for the links to Therapists and Therapist groups.
 * Must sit inside <Suspense>; wraps itself in its own BoardRoot.
 */
export default function TherapistOnboardingPage({ base = '/admin' }) {
  return (
    <BoardRoot>
      <OnboardingBody base={base} />
    </BoardRoot>
  );
}

function OnboardingBody({ base }) {
  const f = useUrlFilters(ONBOARDING_SCHEMA);
  const [typed, setTyped] = useUrlSearch(f, 'q');
  const drawer = useDrawerParam(ONBOARDING_DRAWER_KEY);
  useOpenParam(ONBOARDING_DRAWER_KEY, drawer.open);
  const searchBox = useRef(null);

  const data = useCachedLoad(...ONBOARDING_CACHE, fetchOnboarding);
  const all = data.data?.therapists;
  const rows = useMemo(() => filterOnboarding(all, f.params), [all, f.params]);
  const cols = useMemo(() => columns(), []);
  const therapist = drawer.id ? ((all || []).find((t) => same(t.id, drawer.id)) ?? null) : null;

  // Tasks sent this visit ('id:calendar', 'id:checklist'), as the old page
  // remembered them; the list itself doesn't change until the therapist acts.
  const [sent, setSent] = useState({});
  const [busy, setBusy] = useState(null);
  const sendTask = async (t, kind) => {
    const id = `${t.id}:${kind}`;
    if (busy) return;
    setBusy(id);
    try {
      await tasksApi.create(kind === 'calendar' ? calendarTask(t) : checklistTask(t));
      setSent((s) => ({ ...s, [id]: true }));
      toast.success(
        kind === 'calendar' ? `Asked ${firstName(t.name)} to connect their Google Calendar.` : `Onboarding checklist sent to ${firstName(t.name)}.`,
      );
    } catch (err) {
      toast.error(err?.message || 'Couldn’t send the task.');
    } finally {
      setBusy(null);
    }
  };

  const clearAll = () => {
    f.reset();
    setTyped('');
  };
  const filtered = f.activeCount || typed;
  const router = useRouter();
  const openTherapist = (t) => router.push(`${base}/therapists?therapist=${encodeURIComponent(t.id)}`);

  return (
    <>
      <div className="flex min-w-0 flex-col gap-6 p-4 sm:p-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-title-1-semibold text-text-primary">Therapist onboarding</h1>
            <p className="text-body-regular text-text-secondary">
              Each active therapist’s steps: login, profile, pricing, working hours, Google Calendar and group, least done first. Open one to see
              where each missing step is done.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
              Refresh
            </Button>
            <ButtonLink href={`${base}/therapists`} size="small" leadingIcon={RiUserAddLine}>
              Add a therapist
            </ButtonLink>
          </div>
        </header>

        {data.error && data.hasLoaded ? (
          <p role="alert" className="rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
            {data.error.message || 'Couldn’t reload the list.'}
          </p>
        ) : null}

        <div className="flex min-w-0 items-start gap-4">
          <FilterPanel config={ONBOARDING_FILTERS} filters={f} page={ONBOARDING_VIEWS_PAGE} />
          <AdminTable
            aria-label="Therapist onboarding"
            className="min-w-0 flex-1"
            list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })}
            columns={cols}
            rowLabel={(t) => t.name}
            onRowClick={(t) => drawer.open(t.id)}
            primaryAction={(t) =>
              isComplete(t)
                ? null
                : sent[`${t.id}:checklist`]
                  ? { label: 'Checklist sent', variant: 'secondary', isDisabled: true, onAction: () => {} }
                  : { label: 'Send checklist', variant: 'secondary', isDisabled: Boolean(busy), onAction: () => sendTask(t, 'checklist') }
            }
            rowActions={(t) => {
              const calendarOpen = missingSteps(t).some((s) => s.key === 'calendar') && !sent[`${t.id}:calendar`];
              return [
                { id: 'open', label: 'Open', icon: RiEyeLine, onAction: () => drawer.open(t.id) },
                !isComplete(t) && !sent[`${t.id}:checklist`]
                  ? { id: 'checklist', label: 'Send checklist', icon: RiMailSendLine, onAction: () => sendTask(t, 'checklist') }
                  : null,
                calendarOpen ? { id: 'calendar', label: 'Ask to connect calendar', icon: RiCalendarCheckLine, onAction: () => sendTask(t, 'calendar') } : null,
                { id: 'therapist', label: 'Open in Therapists', icon: RiExternalLinkLine, onAction: () => openTherapist(t) },
              ].filter(Boolean);
            }}
            onSearchShortcut={() => searchBox.current?.querySelector('input')?.focus()}
            search={
              <div ref={searchBox}>
                <SearchField aria-label="Search therapists" placeholder="Name, email or designation" size="small" value={typed} onChange={setTyped} />
              </div>
            }
            toolbar={<FilterPanelButton config={ONBOARDING_FILTERS} filters={f} page={ONBOARDING_VIEWS_PAGE} />}
            exportUrl={`${ONBOARDING_ENDPOINT}${f.query ? `?${f.query}` : ''}`}
            exportFileName="therapist-onboarding.csv"
            noun="therapists"
            emptyIcon={RiListCheck3}
            emptyMessage={filtered ? 'No therapists match these filters.' : 'No active therapists.'}
            emptyActionLabel={filtered ? 'Clear filters' : undefined}
            onEmptyAction={filtered ? clearAll : undefined}
          />
        </div>
      </div>

      <OnboardingDrawer
        therapist={therapist}
        therapistId={drawer.id}
        isOpen={drawer.isOpen}
        onClose={drawer.close}
        isLoading={data.isLoading && !data.hasLoaded}
        error={data.error}
        onRetry={data.reload}
        base={base}
        sent={sent}
        busy={busy}
        onTask={sendTask}
        onOpenTherapist={openTherapist}
      />
    </>
  );
}
