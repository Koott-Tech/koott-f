'use client';

import { useMemo, useState } from 'react';
import { RiArrowLeftSLine, RiBookOpenLine, RiFileSearchLine, RiSave3Line } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { DetailDrawer, EmptyState, useCachedLoad } from '@/components/admin/kit';
import { CARD, FIELD, KitPage, Section } from '@/components/admin/kit/pageUi';
import { DEFINITIONS, FOR_REPORT } from '@/components/marketing/definitions';
import { N } from '@/components/marketing/ui';
import { cx } from '@/lib/board/cx';
import AnalyticsPage, { LinkButton, Notice, ReportState, TextLink, useAnalytics, useAnalyticsReport } from './AnalyticsFrame';
import { marketingRequest } from './marketingApi';
import RealTimePage from './RealTimePage';
import { DEFAULT_OPTIONS, DIM_NAME, EVENT_NAME, findReport, reportExtra } from './reports';
import ReportTable from './ReportTable';
import { buildView } from './reportViews';

/**
 * One report (/marketing/reports/<name>), as a kit page (admin redesign
 * S7.2): its options, a chart, the table (AdminTable: sort by any column,
 * Export CSV), "View report definitions", and for Visitor Journeys a session
 * timeline in a drawer. The custom report saves its question
 * (GET/POST /marketing/saved). Data: GET /marketing/report/<name> for the
 * shared range, plus the report's own options.
 */

const SELECT = cx(FIELD, 'w-full sm:w-auto');

function Select({ label, value, onChange, options }) {
  return (
    <select aria-label={label} className={SELECT} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, text]) => (
        <option key={v} value={v}>
          {text}
        </option>
      ))}
    </select>
  );
}

const CHANNELS = [
  ['', 'All sources'], ['paid_social', 'Paid social'], ['organic_social', 'Organic social'], ['paid_search', 'Paid search'],
  ['organic_search', 'Organic search'], ['direct', 'Direct'], ['referral', 'Referral'], ['whatsapp', 'WhatsApp'],
  ['email', 'Email'], ['ai_platform', 'AI platforms'],
];

/** The report's own options (grouping, attribution, filters). */
function Options({ name, opt, set }) {
  switch (name) {
    case 'traffic-over-time':
      return <Select label="Group by" value={opt.grain} onChange={(v) => set({ grain: v })} options={[['day', 'Group by day'], ['week', 'Group by week'], ['month', 'Group by month']]} />;
    case 'traffic-sources':
      return (
        <Select
          label="Attribution model"
          value={opt.model}
          onChange={(v) => set({ model: v })}
          options={[
            ['last_non_direct', 'Attribution model: Last non-direct'],
            ['first', 'Attribution model: First interaction'],
            ['last', 'Attribution model: Last interaction'],
            ['last_non_direct_facebook', 'Attribution model: Last non-direct (Facebook)'],
            ['last_non_direct_google', 'Attribution model: Last non-direct (Google)'],
          ]}
        />
      );
    case 'page-visits':
      return <Select label="Group by" value={opt.group} onChange={(v) => set({ group: v })} options={[['page', 'Group by page'], ['day', 'Group by day']]} />;
    case 'booking-funnel':
      return (
        <>
          <Select label="Device" value={opt.device} onChange={(v) => set({ device: v })} options={[['', 'All devices'], ['mobile', 'Mobile'], ['desktop', 'Desktop'], ['tablet', 'Tablet']]} />
          <Select label="Traffic source" value={opt.channel} onChange={(v) => set({ channel: v })} options={CHANNELS} />
        </>
      );
    case 'journeys':
      return (
        <>
          <Select
            label="Got as far as"
            value={opt.stage}
            onChange={(v) => set({ stage: v })}
            options={[['', 'Any stage'], ['2', 'Saw a profile or further'], ['3', 'Started booking or further'], ['5', 'Chose a time or further'], ['8', 'Reached checkout or further']]}
          />
          <Select label="Outcome" value={opt.booked} onChange={(v) => set({ booked: v })} options={[['', 'Any outcome'], ['yes', 'Booked'], ['no', 'Did not book']]} />
        </>
      );
    default:
      return null;
  }
}

function Chips({ label, items, selected, onToggle, name }) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-wrap gap-1.5">
      {items.map((k) => {
        const on = selected.includes(k);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(k)}
            className={cx(
              'rounded-full border px-2.5 py-1 text-caption-1-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus-ring',
              on ? 'border-accent-700 bg-accent-700 text-text-white' : 'border-separator-border bg-background-full text-text-secondary hover:bg-background-primary-hover',
            )}
          >
            {name(k)}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The custom report's pickers and the saved questions behind them. A saved
 * report stores the dimensions and events, never any data.
 */
function CustomControls({ opt, set, available }) {
  const saved = useCachedLoad('marketing-saved', 'mine', () => marketingRequest('saved').then((j) => j.data?.reports || []));
  const [title, setTitle] = useState('');
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const dims = available?.dimensions || [];
  const events = available?.events || [];
  const toggle = (key, value) => {
    const list = opt[key] || [];
    const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
    set({ [key]: key === 'dims' ? next.slice(0, 3) : next });
  };
  const save = async () => {
    const n = title.trim();
    if (!n || saving) return;
    setSaving(true);
    try {
      await marketingRequest('saved', { method: 'POST', body: { name: n, config: { dims: opt.dims, events: opt.events } } });
      setTitle('');
      setMsg(`Saved “${n}”.`);
      saved.reload();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setSaving(false);
    }
  };
  const rows = 'grid min-w-0 gap-2 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:items-start';
  return (
    <div className="flex w-full min-w-0 flex-col gap-3 border-t border-separator-border pt-3">
      <div className={rows}>
        <span className="pt-1 text-caption-1-medium text-text-secondary">Group by</span>
        <div className="flex min-w-0 flex-col gap-1">
          <Chips label="Group by" items={dims} selected={opt.dims || []} onToggle={(k) => toggle('dims', k)} name={(k) => DIM_NAME[k] || k} />
          <span className="text-caption-1-regular text-text-tertiary">Up to three.</span>
        </div>
      </div>
      <div className={rows}>
        <span className="pt-1 text-caption-1-medium text-text-secondary">Events</span>
        <div className="flex min-w-0 flex-col gap-1">
          <Chips label="Events" items={events} selected={opt.events || []} onToggle={(k) => toggle('events', k)} name={(k) => k.replace(/_/g, ' ')} />
          {(opt.events || []).length ? null : <span className="text-caption-1-regular text-text-tertiary">All events.</span>}
        </div>
      </div>
      <div className={rows}>
        <span className="pt-2 text-caption-1-medium text-text-secondary">Saved</span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <select
            aria-label="Open a saved report"
            className={SELECT}
            value=""
            onChange={(e) => {
              const r = (saved.data || []).find((x) => x.id === e.target.value);
              if (r) set({ dims: r.config?.dims || [], events: r.config?.events || [] });
            }}
          >
            <option value="">{saved.data?.length ? 'Open a saved report…' : 'No saved reports yet'}</option>
            {(saved.data || []).map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            aria-label="Report name"
            placeholder="Name this report"
            className={cx(FIELD, 'w-full sm:w-56')}
            value={title}
            maxLength={80}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') save();
            }}
          />
          <Button variant="primary" size="small" leadingIcon={RiSave3Line} onClick={save} disabled={!title.trim() || saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
          <span role="status" className="text-caption-1-regular text-text-secondary">
            {msg}
          </span>
        </div>
      </div>
    </div>
  );
}

/** What the numbers on this report mean, in plain words and then exactly. */
function Definitions({ name, isOpen, onClose }) {
  const wanted = FOR_REPORT[name];
  const list = wanted ? DEFINITIONS.filter((d) => wanted.includes(d.term)) : DEFINITIONS;
  return (
    <DetailDrawer isOpen={isOpen} onClose={onClose} size="md" title="Report definitions" subtitle="What each number counts, and what it cannot tell you.">
      <dl className="flex flex-col gap-4">
        {list.map((d) => (
          <div key={d.term} className="flex flex-col gap-1">
            <dt className="text-body-semibold text-text-primary">{d.term}</dt>
            <dd className="text-body-regular text-text-primary">{d.plain}</dd>
            <dd className="text-caption-1-regular text-text-secondary">{d.how}</dd>
          </div>
        ))}
      </dl>
      <p className="text-caption-1-regular text-text-secondary">
        Everything here counts only visitors who accepted analytics cookies, except bookings and revenue, which come
        from the payments table and count everyone.
      </p>
    </DetailDrawer>
  );
}

const stepTime = (at) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Kolkata' });

/** One session's events in order: the drill-down from Visitor Journeys. */
function SessionTimeline({ id, onClose }) {
  const { dates, env } = useAnalytics();
  const s = useCachedLoad(
    'marketing-journey',
    `${id}|${dates.from}|${dates.to}|${env}`,
    () => marketingRequest(`report/journeys?from=${dates.from}&to=${dates.to}&env=${env}&session=${encodeURIComponent(id)}`).then((j) => j.data.session),
    { enabled: Boolean(id) },
  );
  const session = s.data;
  const rows = session?.rows || [];
  const subtitle = session
    ? [session.channel || 'unknown source', session.campaign, session.device, session.region].filter(Boolean).join(' · ')
    : undefined;
  return (
    <DetailDrawer
      isOpen={Boolean(id)}
      onClose={onClose}
      size="md"
      title={`Session ${String(id || '').slice(0, 8)}`}
      subtitle={subtitle}
      isLoading={!session && !s.error}
      error={s.error}
      onRetry={s.reload}
    >
      {rows.length === 0 ? (
        <p className="text-body-regular text-text-tertiary">No events recorded for this session.</p>
      ) : (
        <ol aria-label="Events in this session" className="flex flex-col divide-y divide-separator-border">
          {rows.map((r, i) => (
            <li key={i} className="grid grid-cols-[4.5rem_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 py-2.5">
              <time className="text-caption-1-regular text-text-tertiary tabular-nums">{stepTime(r.at)}</time>
              <b className={cx('text-body-medium', r.step ? 'text-accent-700' : 'text-text-primary')}>{r.step || EVENT_NAME[r.event] || String(r.event).replace(/_/g, ' ')}</b>
              {r.value ? <span className="text-body-medium text-accent-700 tabular-nums">₹{N(r.value)}</span> : <span />}
              {r.path ? (
                <span className="col-start-2 truncate text-caption-1-regular text-text-secondary" title={r.path}>
                  {r.path}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      )}
      {session?.truncated ? <p className="text-caption-1-regular text-text-secondary">Only the first 500 events of this session are shown.</p> : null}
    </DetailDrawer>
  );
}

/** The chart, the note and the table for one answer. */
function ReportBody({ name, def, d, opt, set }) {
  const { dates } = useAnalytics();
  const [session, setSession] = useState(null);
  let view = null;
  let viewError = '';
  // A report that cannot be drawn is one broken card, not a blank page.
  try {
    view = buildView(name, d, opt);
  } catch (e) {
    viewError = e?.message || 'Could not draw this report.';
  }
  if (viewError) {
    return (
      <Notice title="Couldn’t show this report">
        {viewError}. The data arrived but is not the shape this report expects.
      </Notice>
    );
  }
  if (view.message) {
    return (
      <div className={cx(CARD, 'p-4')}>
        <p className="text-body-regular text-text-secondary">{view.message}</p>
      </div>
    );
  }
  const measure = view.measures ? (
    <label className="flex items-center gap-2 text-caption-1-medium text-text-secondary">
      Measure
      <select aria-label="Measure" className={FIELD} value={view.measure} onChange={(e) => set({ measure: e.target.value })}>
        {view.measures.map((m) => (
          <option key={m.k} value={m.k}>
            {m.h}
          </option>
        ))}
      </select>
    </label>
  ) : null;
  return (
    <>
      {view.chart ? (
        <Section title="Chart" id="report-chart" actions={measure}>
          <div className="flex min-w-0 flex-col gap-3">
            {view.chart}
            {view.note ? <p className="text-caption-1-regular text-text-secondary">{view.note}</p> : null}
          </div>
        </Section>
      ) : null}
      <ReportTable
        key={`${name}|${d.group || ''}|${d.grain || ''}|${(d.dims || []).join()}`}
        label={def.t}
        cols={view.cols}
        rows={view.rows}
        summary={view.summary}
        sortKey={view.sortKey}
        csvName={`koott-${name}-${dates.from}-to-${dates.to}.csv`}
        onRowClick={name === 'journeys' ? (r) => setSession(r.session) : undefined}
        rowLabel={name === 'journeys' ? (r) => `Session ${String(r.session).slice(0, 8)}` : undefined}
      />
      {name === 'journeys' ? <SessionTimeline id={session} onClose={() => setSession(null)} /> : null}
    </>
  );
}

function Report({ name, def }) {
  const { href } = useAnalytics();
  const [opt, setOpt] = useState(DEFAULT_OPTIONS);
  const [defsOpen, setDefsOpen] = useState(false);
  const set = (patch) => setOpt((o) => ({ ...o, ...patch }));
  const extra = useMemo(() => reportExtra(name, opt), [name, opt]);
  const report = useAnalyticsReport(`report/${name}`, { extra });
  const options = <Options name={name} opt={opt} set={set} />;
  return (
    <>
      <nav aria-label="Breadcrumb" className="-mt-1 flex items-center gap-1 text-caption-1-medium text-text-secondary">
        <RiArrowLeftSLine className="size-4" aria-hidden />
        <TextLink href={href('/marketing/reports')}>All reports</TextLink>
      </nav>
      <div className={cx(CARD, 'flex min-w-0 flex-wrap items-center gap-2 p-3')}>
        {options}
        <Button variant="ghost" size="small" leadingIcon={RiBookOpenLine} onClick={() => setDefsOpen(true)}>
          View report definitions
        </Button>
        {report.updating ? (
          <span role="status" className="text-caption-1-medium text-text-tertiary">
            Updating…
          </span>
        ) : null}
        {name === 'custom' ? <CustomControls opt={opt} set={set} available={report.data?.available} /> : null}
      </div>
      <ReportState report={report}>{(d) => <ReportBody name={name} def={def} d={d} opt={opt} set={set} />}</ReportState>
      <Definitions name={name} isOpen={defsOpen} onClose={() => setDefsOpen(false)} />
    </>
  );
}

/** A report name nobody wrote: the kit's empty state, and the way back. */
function NotFound() {
  return (
    <KitPage title="Report not found">
      <div className={CARD}>
        <EmptyState icon={RiFileSearchLine} message="There is no report at this address. It may have been renamed." />
        <div className="flex justify-center pb-6">
          <LinkButton href="/marketing/reports">All reports</LinkButton>
        </div>
      </div>
    </KitPage>
  );
}

export default function ReportPage({ name }) {
  if (name === 'realtime') return <RealTimePage />;
  const def = findReport(name);
  if (!def) return <NotFound />;
  return (
    <AnalyticsPage title={def.t} description={def.d}>
      <Report name={name} def={def} />
    </AnalyticsPage>
  );
}
