'use client';

import { useMemo, useState } from 'react';
import { RiArrowRightSLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { StatCard, useCachedLoad } from '@/components/admin/kit';
import { FIELD, LABEL, PageSpinner, Section } from '@/components/admin/kit/pageUi';
import { fmtDay, N } from '@/components/marketing/ui';
import { cx } from '@/lib/board/cx';
import AnalyticsPage, { DATES_ONLY, Notice, useAnalytics } from './AnalyticsFrame';
import { BarList, ColumnChart, Panel, TrendChart } from './charts';
import { marketingRequest } from './marketingApi';
import ReportTable from './ReportTable';

/**
 * Bookings & slots (/marketing/bookings): bookings, sessions, slots and
 * clients at three levels, Everyone → a team → one therapist (admin redesign
 * S7.2; the old Operations section). Data, unchanged:
 * - GET /marketing/ops/teams, once (teams don't follow the dates);
 * - GET /marketing/ops/therapists?scope= for the team picked;
 * - GET /marketing/ops/overview?from&to&scope for the shared dates.
 * The scope goes to the API, so a team's figures are the server's. These
 * reports read bookings and slots, not the analytics tables, so the page
 * works when /marketing/meta says "Almost there" (requireMeta={false}).
 *
 * Kept apart on purpose: booking time (when the reservation was made) and
 * session time (when the appointment is); slots opened in the period, slots
 * bookable now and slots whose appointment falls in the period are three
 * different measurements and are never added together.
 */

const ALL = 'all';
const scopeOf = (team, therapist) => (therapist ? `therapist:${therapist.id}` : team ? `team:${team.id}` : ALL);
const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const SLOT_SERIES = [
  { key: 'slots', label: 'Total' },
  { key: 'bookable', label: 'Bookable' },
];
const asList = (j) => (Array.isArray(j?.data) ? j.data : []);

/**
 * Two-hour bands; empty bands stay so quiet hours read as quiet. The busiest
 * band is read off the bars, so the caption always matches the chart.
 */
function Distribution({ bands = [], label, empty }) {
  const total = bands.reduce((a, b) => a + (b.sessions || 0), 0);
  if (!total) return <p className="text-body-regular text-text-tertiary">{empty}</p>;
  const peak = bands.reduce((a, b) => (b.sessions > a.sessions ? b : a), bands[0]);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ColumnChart label={label} valueLabel="Sessions" rows={bands.map((b) => ({ label: String(b.label).split('–')[0], value: b.sessions }))} />
      <p className="text-caption-1-regular text-text-secondary">
        Busiest: <b className="font-medium text-text-primary">{peak.label}</b>, {N(peak.sessions)} of {N(total)} ({share(peak.sessions, total)}%)
      </p>
    </div>
  );
}

/**
 * Said plainly when there is nothing to show: an empty chart would read as
 * "no slots were opened" when the truth may be "nobody was recording".
 */
function TrackingNote({ since }) {
  return (
    <p className="text-body-regular text-text-tertiary">
      {since ? (
        <>
          No slots were opened in this period. Opening history has been recorded since{' '}
          <b className="font-medium text-text-secondary">{fmtDay(String(since).slice(0, 10))}</b>; anything before that was not tracked.
        </>
      ) : (
        'Slot opening history starts from the first slot opened after this feature went live. Nothing has been recorded yet, and earlier openings cannot be recovered: availability only ever stored the current state.'
      )}
    </p>
  );
}

function Crumbs({ team, therapist, onAll, onTeam }) {
  const crumb = 'text-body-medium text-accent-700 hover:underline focus-visible:underline';
  return (
    <nav aria-label="Report level" className="flex min-w-0 flex-wrap items-center gap-1 text-body-medium">
      {team ? (
        <button type="button" className={crumb} onClick={onAll}>
          All of Koott
        </button>
      ) : (
        <span aria-current="page" className="text-text-primary">
          All of Koott
        </span>
      )}
      {team ? (
        <>
          <RiArrowRightSLine className="size-4 text-foreground-icon-tertiary" aria-hidden />
          {therapist ? (
            <button type="button" className={crumb} onClick={onTeam}>
              {team.name}
            </button>
          ) : (
            <span aria-current="page" className="text-text-primary">
              {team.name}
            </span>
          )}
        </>
      ) : null}
      {therapist ? (
        <>
          <RiArrowRightSLine className="size-4 text-foreground-icon-tertiary" aria-hidden />
          <span aria-current="page" className="truncate text-text-primary">
            {therapist.name}
          </span>
        </>
      ) : null}
    </nav>
  );
}

function Overview({ data, team, therapist, nameOf, drill }) {
  const { kpis, bookingTime, sessionTime, clients, slotOpenings, slots, comparison } = data;
  const byTeam = comparison?.groupBy === 'team';
  const slotRows = useMemo(() => (slots?.byDay || []).map((d) => ({ day: d.date, slots: d.slots, bookable: d.bookable })), [slots]);
  const compareCols = useMemo(
    () => [
      { k: 'name', h: byTeam ? 'Team' : 'Therapist' },
      { k: 'sessions', h: 'Sessions', n: 1, fmt: N },
      { k: 'newClients', h: 'New', n: 1, fmt: N },
      { k: 'returningClients', h: 'Returning', n: 1, fmt: N },
      { k: 'slotsScheduled', h: 'Slots', n: 1, fmt: N },
      { k: 'slotsBookable', h: 'Bookable', n: 1, fmt: N },
      { k: 'slotsOpened', h: 'Opened', n: 1, fmt: N },
      {
        k: 'open',
        h: '',
        csv: () => '',
        render: (r) => (
          <Button variant="secondary" size="small" onClick={() => drill(r)} aria-label={`View more: ${r.name}`}>
            View more
          </Button>
        ),
      },
    ],
    [byTeam, drill],
  );
  const openingCols = useMemo(
    () => [
      { k: 'psychologistId', h: 'Therapist', fmt: (v) => nameOf(v), sortValue: (r) => nameOf(r.psychologistId) },
      { k: 'slotDate', h: 'Appointment', fmt: (v) => fmtDay(v) },
      { k: 'slotTime', h: 'Start', fmt: (v) => String(v || '').slice(0, 5) },
      { k: 'openedDate', h: 'Opened on', fmt: (v) => fmtDay(v) },
      { k: 'openedAt', h: 'At', fmt: (v) => new Date(v).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) },
      { k: 'leadDays', h: 'Notice', n: 1, fmt: (v, r) => (r.sameDay ? 'Same day' : `${v}d ahead`) },
      { k: 'actor', h: 'By' },
    ],
    [nameOf],
  );
  const openingRows = useMemo(() => (slotOpenings.openings || []).map((o, i) => ({ ...o, id: `${o.psychologistId}-${o.slotDate}-${o.slotTime}-${i}` })), [slotOpenings]);

  return (
    <>
      <section aria-labelledby="ops-glance" className="flex min-w-0 flex-col gap-3">
        <h2 id="ops-glance" className="text-body-semibold text-text-primary">
          At a glance
        </h2>
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard label="Sessions" value={N(kpis.sessions)} hint={`${N(clients.sessions.new)} new · ${N(clients.sessions.returning)} returning`} />
          <StatCard label="New clients" value={N(kpis.newClients)} hint={`${N(kpis.returningClients)} returning. People booking with Koott for the first time, counted once each.`} />
          <StatCard label="Peak booking hour" value={kpis.peakBookingHour || '—'} hint="When clients make reservations." />
          <StatCard label="Peak session hour" value={kpis.peakSessionHour || '—'} hint="When appointments are scheduled." />
          <StatCard label="Slots opened" value={N(kpis.slotsOpened)} hint={`${N(kpis.slotsOpenedByPeople)} by a person. The nightly job opens most; the second figure counts therapists and admins only.`} />
          <StatCard label="Bookable now" value={N(kpis.slotsBookable)} hint={`of ${N(kpis.slotsScheduled)} in this period: slots nobody has taken.`} />
        </div>
      </section>

      <Section title="When clients book, and when they meet" id="ops-when">
        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          <Panel title="Booking time" info="When the reservation was made, not when the session is.">
            <Distribution label="Bookings made by time of day" bands={bookingTime.bands} empty="No bookings were made in this period." />
          </Panel>
          <Panel title="Session time" info="When the appointment is scheduled.">
            <Distribution label="Sessions held by time of day" bands={sessionTime.bands} empty="No sessions fall in this period." />
          </Panel>
        </div>
      </Section>

      <Section title="Slots" id="ops-slots">
        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          <Panel title="Available by day" info="Slots whose appointment falls on that day, and how many are still bookable.">
            {slotRows.length ? (
              <TrendChart label="Slots by day" rows={slotRows} series={SLOT_SERIES} height={200} />
            ) : (
              <p className="text-body-regular text-text-tertiary">No availability recorded for these dates.</p>
            )}
          </Panel>
          <Panel title="How far ahead slots open" info="Days between opening a slot and the appointment itself.">
            {slotOpenings.total ? (
              <BarList
                label="How far ahead slots open"
                rows={[
                  { label: 'Same day', value: slotOpenings.leadTime.sameDay },
                  { label: 'Within 3 days', value: slotOpenings.leadTime.within3 },
                  { label: 'Within a week', value: slotOpenings.leadTime.within7 },
                  { label: 'More than a week', value: slotOpenings.leadTime.beyond7 },
                ]}
              />
            ) : (
              <TrackingNote since={slotOpenings.trackingSince} />
            )}
          </Panel>
        </div>
      </Section>

      {!therapist && comparison?.rows?.length > 0 ? (
        <section aria-labelledby="ops-compare" className="flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id="ops-compare" className="text-body-semibold text-text-primary">
              {team ? `Therapists in ${team.name}` : 'Teams'}
            </h2>
            <p className="text-caption-1-regular text-text-secondary">
              {byTeam ? 'How the teams compare' : 'How the therapists compare'}: the same figures as above, split into its parts. They add up to the totals at the top. Open a row to look closer.
            </p>
          </div>
          <ReportTable
            key={scopeOf(team, therapist)}
            label={byTeam ? 'Teams' : 'Therapists'}
            cols={compareCols}
            rows={comparison.rows}
            sortKey={false}
            noun={byTeam ? 'teams' : 'therapists'}
            onRowClick={drill}
            rowLabel={(r) => r.name}
          />
        </section>
      ) : null}

      <section aria-labelledby="ops-history" className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 id="ops-history" className="text-body-semibold text-text-primary">
            Slot opening history
          </h2>
          <p className="text-caption-1-regular text-text-secondary">Every slot opened in this period: the appointment it is for, and the moment it became bookable.</p>
        </div>
        {openingRows.length ? (
          <ReportTable
            key={`h-${scopeOf(team, therapist)}`}
            label="Slot opening history"
            cols={openingCols}
            rows={openingRows}
            sortKey={false}
            noun="slots"
            keyboardShortcuts={false}
          />
        ) : (
          <TrackingNote since={slotOpenings.trackingSince} />
        )}
      </section>
    </>
  );
}

function Bookings() {
  const { dates } = useAnalytics();
  const [team, setTeam] = useState(null);
  const [therapist, setTherapist] = useState(null);
  const scope = scopeOf(team, therapist);
  const teamScope = team ? `team:${team.id}` : ALL;

  const teamsLoad = useCachedLoad('marketing-ops-teams', ALL, () => marketingRequest('ops/teams').then(asList));
  // The therapist list follows the team: Team B offers only Team B's therapists.
  const peopleLoad = useCachedLoad('marketing-ops-therapists', teamScope, () =>
    marketingRequest(`ops/therapists?scope=${encodeURIComponent(teamScope)}`).then(asList),
  );
  const key = `from=${dates.from}&to=${dates.to}&scope=${encodeURIComponent(scope)}`;
  const overview = useCachedLoad('marketing-ops-overview', key, () => marketingRequest(`ops/overview?${key}`).then((j) => ({ key, d: j.data })));
  const teams = useMemo(() => teamsLoad.data || [], [teamsLoad.data]);
  const people = useMemo(() => peopleLoad.data || [], [peopleLoad.data]);
  const data = overview.data?.d || null;
  const updating = Boolean(overview.data) && overview.data.key !== key && !overview.error;

  const nameOf = useMemo(() => {
    const byId = new Map(people.map((p) => [p.id, p.name]));
    return (id) => byId.get(id) || 'Therapist';
  }, [people]);

  const drill = useMemo(
    () => (r) => {
      if (data?.comparison?.groupBy === 'team') {
        // Ungrouped is a real scope, not a team row to look up.
        setTeam(teams.find((t) => t.id === r.id) || { id: r.id, name: r.name });
        setTherapist(null);
      } else {
        setTherapist({ id: r.id, name: r.name });
      }
    },
    [data, teams],
  );

  return (
    <>
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Crumbs
          team={team}
          therapist={therapist}
          onAll={() => {
            setTeam(null);
            setTherapist(null);
          }}
          onTeam={() => setTherapist(null)}
        />
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <label className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
            <span className={LABEL}>Team</span>
            <select
              className={cx(FIELD, 'min-w-0 flex-1 sm:w-48 sm:flex-none')}
              value={team?.id || ''}
              onChange={(e) => {
                setTeam(teams.find((t) => t.id === e.target.value) || null);
                setTherapist(null);
              }}
            >
              <option value="">All teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.therapists})
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none">
            <span className={LABEL}>Therapist</span>
            <select
              className={cx(FIELD, 'min-w-0 flex-1 sm:w-48 sm:flex-none')}
              value={therapist?.id || ''}
              onChange={(e) => setTherapist(people.find((p) => p.id === e.target.value) || null)}
            >
              <option value="">All therapists</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {updating ? (
            <span role="status" className="text-caption-1-medium text-text-tertiary">
              Updating…
            </span>
          ) : null}
        </div>
      </div>
      {overview.error && !data ? (
        <Notice title="Couldn’t load this report" onRetry={overview.reload}>
          {overview.error.message}
        </Notice>
      ) : !data ? (
        <PageSpinner label="Loading bookings and slots" />
      ) : (
        <Overview data={data} team={team} therapist={therapist} nameOf={nameOf} drill={drill} />
      )}
    </>
  );
}

export default function BookingsPage() {
  return (
    <AnalyticsPage title="Bookings & slots" description="Bookings, sessions, slots and clients: for everyone, a team or one therapist." controls={DATES_ONLY} requireMeta={false}>
      <Bookings />
    </AnalyticsPage>
  );
}
