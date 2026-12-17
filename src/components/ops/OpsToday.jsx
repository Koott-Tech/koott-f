'use client';

/**
 * Operations → Today: today's sessions, leads waiting for a call or due a follow-up,
 * and overdue tasks — the first screen of the day.
 * On the BoardUI kit since story 16.2 (KitPage, Section cards, status colours).
 */
import { fmtDeadline } from '@/components/tasks/taskUi';
import { SOURCE_LABEL } from '@/components/admin/leads/leadFormat';
import useTodayData from './useTodayData';
import { CARD, KitPage } from '@/components/admin/kit/pageUi';

const t12 = (t) => {
  if (!t) return '';
  const [h, m] = String(t).split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
};
const nameOf = (rel) => {
  const r = Array.isArray(rel) ? rel[0] : rel;
  return r ? `${r.first_name || ''} ${r.last_name || ''}`.trim() || r.child_name || '—' : '—';
};

const MUTED = 'px-4 py-6 text-body-regular text-text-secondary';
const ERROR = 'px-4 py-3 text-body-regular text-text-destructive';
const ROW_LINK = 'block px-4 py-2.5 outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring';

function Card({ title, count, href, linkLabel, children }) {
  return (
    <section className={CARD}>
      <div className="flex items-center justify-between gap-3 border-b border-separator-border px-4 py-3">
        <h2 className="text-body-semibold text-text-primary">{title}{count !== undefined && <span className="ms-1.5 text-text-tertiary">{count}</span>}</h2>
        {href && <a href={href} className="text-caption-1-medium text-accent-700 hover:underline">{linkLabel}</a>}
      </div>
      <div className="divide-y divide-separator-border">{children}</div>
    </section>
  );
}

export default function OpsToday({ base = '/operations' }) {
  // The data is shared with the admin Home queue (useTodayData).
  const { sessions, leads: allLeads, tasks, errors } = useTodayData({ tasks: true });
  const leads = allLeads ? allLeads.slice(0, 12) : null;

  const sorted = (sessions || []).slice().sort((a, b) => String(a.scheduled_time).localeCompare(String(b.scheduled_time)));
  const dateLabel = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

  return (
    <KitPage title="Today" description={dateLabel} maxWidth="max-w-7xl">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <Card title="Today's sessions" count={sessions?.length} href={`${base}/bookings`} linkLabel="All bookings">
            {!sessions && <div className={MUTED}>Loading…</div>}
            {errors.sessions && <div role="alert" className={ERROR}>{errors.sessions}</div>}
            {sorted.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="w-20 shrink-0 text-body-semibold text-text-primary">{t12(s.scheduled_time)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-body-regular text-text-primary">{nameOf(s.client)} <span className="text-text-tertiary">with</span> {nameOf(s.psychologist)}</div>
                  <div className="text-caption-1-regular capitalize text-text-secondary">{String(s.status || '').replace(/_/g, ' ')}{s.google_meet_link ? ' · Meet link ready' : ' · no Meet link'}</div>
                </div>
                {s.google_meet_link && <a href={s.google_meet_link} target="_blank" rel="noreferrer" className="shrink-0 text-caption-1-medium text-accent-700 hover:underline">Meet</a>}
              </div>
            ))}
            {sessions && !sorted.length && !errors.sessions && <div className={MUTED}>No sessions today.</div>}
          </Card>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Leads to call" count={leads?.length} href={`${base}/leads`} linkLabel="All leads">
            {!leads && <div className={MUTED}>Loading…</div>}
            {errors.leads && <div role="alert" className={ERROR}>{errors.leads}</div>}
            {(leads || []).map((l) => (
              <a key={l.id} href={`${base}/leads?lead=${l.id}`} className={ROW_LINK}>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-body-regular text-text-primary">{l.name || l.phone || 'Lead'}</span>
                  {l.waitingTooLong ? <span className="shrink-0 text-caption-2-semibold text-text-destructive">2h+ waiting</span>
                    : l.followUpDue ? <span className="shrink-0 rounded-md bg-status-yellow-background px-1.5 text-caption-2-semibold text-status-yellow-text">follow-up due</span> : null}
                </div>
                <div className="text-caption-1-regular text-text-secondary">{SOURCE_LABEL[l.source] || l.source}{l.source_detail ? ` · ${l.source_detail}` : ''}</div>
              </a>
            ))}
            {leads && !leads.length && !errors.leads && <div className={MUTED}>Nobody waiting. 👍</div>}
          </Card>
          <Card title="Overdue tasks" count={tasks?.length} href={`${base}/tasks`} linkLabel="Tasks">
            {!tasks && <div className={MUTED}>Loading…</div>}
            {errors.tasks && <div role="alert" className={ERROR}>{errors.tasks}</div>}
            {(tasks || []).slice(0, 8).map((t) => (
              <a key={t.id} href={`${base}/tasks?task=${t.id}`} className={ROW_LINK}>
                <div className="truncate text-body-regular text-text-primary">{t.title}</div>
                <div className="text-caption-1-medium text-text-destructive">Due {fmtDeadline(t)} · {t.claimedBy?.name || t.assignee.name}</div>
              </a>
            ))}
            {tasks && !tasks.length && !errors.tasks && <div className={MUTED}>Nothing overdue.</div>}
          </Card>
        </div>
      </div>
    </KitPage>
  );
}
