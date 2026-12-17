'use client';

/**
 * The Tasks page every dashboard shares — Notion-style.
 *
 *   Lists:  My tasks · Assigned by me · Overdue · All tasks (Admin) · Archived · Workload (Admin)
 *   Views:  Board (drag a card to change its status) · Table (sort / filter) · Calendar
 *   Saved filters live in this browser.
 *
 * Opened with ?task=<id> it shows that task (links from notifications and emails).
 * On the BoardUI kit since story 16.2 (KitPage, pill tabs, segmented control,
 * the kit's table and fields, DetailDrawer); same calls and words.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine, RiCloseLine } from '@remixicon/react';
import { tasksApi } from '@/lib/api/staff';
import { useVisiblePoll } from '@/lib/useVisiblePoll';
import { useAuth } from '@/contexts/AuthContext';
import EmptyState from '@/components/admin/kit/EmptyState';
import SkeletonRows from '@/components/admin/kit/SkeletonRows';
import { CARD, FIELD, KitPage, TABLE, TableScroll } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { PillTab, PillTabList } from '@/components/board/base/tabs/pill-tab';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { ProgressTrack } from '@/components/board/base/progress/progress';
import { cx } from '@/lib/board/cx';
import TaskDrawer from './TaskDrawer';
import {
  Modal, PRIORITIES, PRIORITY_RANK, PriorityChip, STATUSES, StatusChip, TaskForm, fmtDeadline, statusOf,
} from './taskUi';

const SAVED_KEY = 'koott_task_filters_v1';
const loadSaved = () => { try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch (_) { return []; } };
const storeSaved = (list) => { try { localStorage.setItem(SAVED_KEY, JSON.stringify(list)); } catch (_) { /* private mode */ } };

const META = 'text-caption-1-regular text-text-secondary';
const OVERDUE = 'text-caption-1-medium text-text-destructive';

function TaskCard({ task, onOpen, draggable, onDragStart }) {
  return (
    <button
      type="button" draggable={draggable} onDragStart={onDragStart} onClick={() => onOpen(task.id)}
      className={cx(CARD, 'block w-full p-3 text-start shadow-xs outline-none transition-shadow duration-150 ease hover:shadow-sm focus-visible:ring-2 focus-visible:ring-border-focus-ring')}
    >
      <div className="text-body-medium text-text-primary">{task.title}</div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <PriorityChip priority={task.priority} />
        {task.deadline && <span className={task.overdue ? OVERDUE : META}>{task.overdue ? 'Overdue · ' : ''}{fmtDeadline(task)}</span>}
        {task.checklistTotal > 0 && <span className={META}>☑ {task.checklistDone}/{task.checklistTotal}</span>}
        {task.recurrence && <span className={META}>↻</span>}
      </div>
      <div className={cx(META, 'mt-2 truncate')}>
        {task.claimedBy ? task.claimedBy.name : task.assignee.name}{task.creator.type === 'system' ? ' · automatic' : ` · from ${task.creator.name}`}
      </div>
    </button>
  );
}

function Board({ tasks, onOpen, onMove }) {
  const [over, setOver] = useState(null);
  return (
    <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0 lg:grid lg:grid-cols-4 lg:overflow-visible">
      {STATUSES.map((s) => {
        const col = tasks.filter((t) => t.status === s.value);
        return (
          <div
            key={s.value}
            onDragOver={(e) => { e.preventDefault(); setOver(s.value); }}
            onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData('text/task'); if (id) onMove(id, s.value); }}
            className={cx('w-[78vw] max-w-[320px] shrink-0 snap-start rounded-2xl p-2.5 sm:w-72 lg:w-auto lg:max-w-none', over === s.value ? 'bg-background-tertiary-hover' : 'bg-background-secondary-default')}
          >
            <div className="mb-2 flex items-center gap-2 px-1">
              <span className={cx('size-2 rounded-full', s.dot)} aria-hidden />
              <span className="text-body-semibold text-text-primary">{s.label}</span>
              <span className="text-caption-1-regular text-text-tertiary">{col.length}</span>
            </div>
            <div className="flex flex-col gap-2">
              {col.map((t) => (
                <TaskCard key={t.id} task={t} onOpen={onOpen} draggable onDragStart={(e) => e.dataTransfer.setData('text/task', t.id)} />
              ))}
              {!col.length && <div className="rounded-xl border border-dashed border-separator-border-strong px-3 py-6 text-center text-caption-1-regular text-text-tertiary">Drop a task here</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const SORTS = {
  deadline: (a, b) => (a.deadline ? new Date(a.deadline) : Infinity) - (b.deadline ? new Date(b.deadline) : Infinity),
  priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  status: (a, b) => STATUSES.findIndex((s) => s.value === a.status) - STATUSES.findIndex((s) => s.value === b.status),
  title: (a, b) => a.title.localeCompare(b.title),
  assignee: (a, b) => a.assignee.name.localeCompare(b.assignee.name),
  created: (a, b) => new Date(b.created_at) - new Date(a.created_at),
};

function Table({ tasks, onOpen, sort, setSort }) {
  const sorted = [...tasks].sort(SORTS[sort.by] || SORTS.created);
  if (sort.dir === 'desc') sorted.reverse();
  const Th = ({ by, children }) => (
    <th aria-sort={sort.by === by ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => setSort({ by, dir: sort.by === by && sort.dir === 'asc' ? 'desc' : 'asc' })} className="rounded outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring">
        {children}{sort.by === by ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  );
  return (
    <>
      {/* Phones: one card per task */}
      <div className="flex flex-col gap-2 md:hidden">
        {sorted.map((t) => (
          <button key={t.id} type="button" onClick={() => onOpen(t.id)} className={cx(CARD, 'block w-full p-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring')}>
            <div className="text-body-medium text-text-primary">{t.title}</div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <StatusChip status={t.status} /><PriorityChip priority={t.priority} />
              {t.deadline && <span className={t.overdue ? OVERDUE : META}>{fmtDeadline(t)}</span>}
            </div>
            <div className={cx(META, 'mt-1')}>{t.claimedBy?.name || t.assignee.name} · from {t.creator.name}</div>
          </button>
        ))}
      </div>
      <div className={cx(CARD, 'hidden md:block')}>
        <TableScroll>
          <table className={cx(TABLE, 'w-full')} aria-label="Tasks">
            <thead><tr>
              <Th by="title">Task</Th><Th by="assignee">Assigned to</Th><Th by="status">Status</Th>
              <Th by="priority">Priority</Th><Th by="deadline">Deadline</Th><Th by="created">Created by</Th>
            </tr></thead>
            <tbody>
              {sorted.map((t) => (
                <tr key={t.id} onClick={() => onOpen(t.id)} className="cursor-pointer">
                  <td className="max-w-[360px]">
                    <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(t.id); }} className="line-clamp-2 text-start text-body-regular text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{t.title}</button>
                    {t.link_label && <span className={cx(META, 'mt-0.5 block')}>↳ {t.link_label}</span>}
                  </td>
                  <td>{t.claimedBy?.name || t.assignee.name}</td>
                  <td><StatusChip status={t.status} /></td>
                  <td><PriorityChip priority={t.priority} /></td>
                  <td className={cx('whitespace-nowrap', t.overdue && OVERDUE)}>{fmtDeadline(t) || '—'}</td>
                  <td className="text-text-secondary">{t.creator.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      </div>
    </>
  );
}

function CalendarView({ tasks, onOpen }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const days = useMemo(() => {
    const first = new Date(month);
    const cells = Array(first.getDay()).fill(null);
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= last; i += 1) cells.push(new Date(month.getFullYear(), month.getMonth(), i));
    return cells;
  }, [month]);
  const byDay = useMemo(() => {
    const m = {};
    tasks.filter((t) => t.deadline).forEach((t) => {
      const k = new Date(new Date(t.deadline).getTime() + 330 * 60000).toISOString().slice(0, 10);
      (m[k] = m[k] || []).push(t);
    });
    return m;
  }, [tasks]);
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = key(new Date());
  const tone = (t) => (t.status === 'done' ? 'bg-status-lime-background text-status-lime-text line-through'
    : t.overdue ? 'bg-status-rose-background text-status-rose-text' : TONE_BY_STATUS[statusOf(t.status).value] || TONE_BY_STATUS.todo);
  return (
    <div className={cx(CARD, 'p-3')}>
      <div className="mb-3 flex items-center justify-between">
        <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowLeftSLine} aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
        <span className="text-body-semibold text-text-primary">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</span>
        <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowRightSLine} aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-separator-border text-caption-1-regular">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <div key={d} className="bg-background-secondary-default py-1.5 text-center text-caption-1-medium text-text-secondary">{d}</div>)}
        {days.map((d, i) => (
          <div key={i} className={cx('min-h-[72px] min-w-0 bg-background-full p-1 sm:min-h-[96px]', d && key(d) === today && 'ring-2 ring-inset ring-border-focus-ring')}>
            {d && (
              <>
                <div className="mb-1 text-caption-1-regular text-text-tertiary">{d.getDate()}</div>
                <div className="flex flex-col gap-1">
                  {(byDay[key(d)] || []).slice(0, 3).map((t) => (
                    <button key={t.id} type="button" onClick={() => onOpen(t.id)} title={t.title}
                      className={cx('block w-full truncate rounded px-1 py-0.5 text-start text-[10px] outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:text-[11px]', tone(t))}>
                      {t.title}
                    </button>
                  ))}
                  {(byDay[key(d)] || []).length > 3 && <div className="text-[10px] text-text-tertiary">+{byDay[key(d)].length - 3} more</div>}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
const TONE_BY_STATUS = {
  todo: 'bg-background-tertiary-default text-text-secondary',
  in_progress: 'bg-status-blue-background text-status-blue-text',
  waiting: 'bg-status-yellow-background text-status-yellow-text',
  done: 'bg-status-lime-background text-status-lime-text',
  cancelled: 'bg-background-secondary-default text-text-secondary',
};

function Workload({ onPick }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => { tasksApi.workload().then((d) => setRows(d.workload)).catch((e) => setErr(e.message)); }, []);
  if (err) return <div role="alert" className="text-body-regular text-text-destructive">{err}</div>;
  if (!rows) return <div className="text-body-regular text-text-secondary">Loading…</div>;
  const max = Math.max(1, ...rows.map((r) => r.open));
  return (
    <div className={CARD}>
      {rows.map((r) => (
        <button key={r.key} type="button" onClick={() => onPick(r.key)} className="flex w-full items-center gap-3 border-b border-separator-border px-4 py-3 text-start outline-none last:border-0 hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring">
          <div className="w-40 shrink-0 sm:w-56">
            <div className="truncate text-body-medium text-text-primary">{r.name}</div>
            <div className={cx(META, 'capitalize')}>{r.role === 'psychologist' ? 'Therapist' : r.role}</div>
          </div>
          <ProgressTrack className="flex-1" percentage={(r.open / max) * 100} />
          <div className="w-28 text-end text-caption-1-regular text-text-secondary"><strong className="text-text-primary">{r.open}</strong> open{r.overdue ? <span className={cx(OVERDUE, 'ms-1')}>· {r.overdue} overdue</span> : ''}</div>
        </button>
      ))}
      {!rows.length && <EmptyState message="No open tasks. 🎉" />}
    </div>
  );
}

export default function TasksPage({ title = 'Tasks' }) {
  const { user } = useAuth();
  const role = user?.role;
  const isAdmin = role === 'admin' || role === 'superadmin';
  const [list, setList] = useState('mine');
  const [view, setView] = useState('board');
  const [tasks, setTasks] = useState(null);
  const [me, setMe] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [priority, setPriority] = useState('');
  const [assignee, setAssignee] = useState('');
  const [sort, setSort] = useState({ by: 'deadline', dir: 'asc' });
  const [openId, setOpenId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [saved, setSaved] = useState([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setSaved(loadSaved());
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.get('task')) setOpenId(p.get('task'));
      const v = localStorage.getItem('koott_task_view');
      if (v) setView(v);
    } catch (_) { /* no storage */ }
  }, []);
  useEffect(() => { try { localStorage.setItem('koott_task_view', view); } catch (_) { /* no storage */ } }, [view]);

  const load = useCallback(async () => {
    if (list === 'workload') return;
    setErr('');
    try {
      const d = await tasksApi.list({
        view: list === 'archived' ? 'visible' : list, archived: list === 'archived' ? '1' : undefined,
        q: q || undefined, priority: priority || undefined, assignee: assignee || undefined,
      });
      setTasks(d.tasks); setMe(d.me);
    } catch (e) { setErr(e.message); setTasks([]); }
  }, [list, q, priority, assignee]);
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t); }, [load, q, tick]);
  // Others change tasks too: refresh every minute while the page is open.
  useVisiblePoll(() => setTick((n) => n + 1), 60000);
  // A task added from the task bar on this page: refresh the list (it used to reload the page).
  useEffect(() => {
    const onChanged = () => setTick((n) => n + 1);
    window.addEventListener('koott:tasks-changed', onChanged);
    return () => window.removeEventListener('koott:tasks-changed', onChanged);
  }, []);

  const moveTask = async (id, status) => {
    setTasks((ts) => ts.map((t) => (t.id === id ? { ...t, status } : t)));
    try { await tasksApi.update(id, { status }); setTick((n) => n + 1); } catch (e) { setErr(e.message); setTick((n) => n + 1); }
  };

  const openTask = (id) => {
    setOpenId(id);
    try { const u = new URL(window.location.href); u.searchParams.set('task', id); window.history.replaceState(null, '', u); } catch (_) { /* ignore */ }
  };
  const closeTask = () => {
    setOpenId(null);
    try { const u = new URL(window.location.href); u.searchParams.delete('task'); window.history.replaceState(null, '', u); } catch (_) { /* ignore */ }
  };

  const saveFilter = () => {
    const name = window.prompt('Name this filter (e.g. "Urgent tasks this week")');
    if (!name) return;
    const next = [...saved.filter((s) => s.name !== name), { name, list, q, priority, assignee, view }];
    setSaved(next); storeSaved(next);
  };
  const applyFilter = (f) => { setList(f.list); setQ(f.q || ''); setPriority(f.priority || ''); setAssignee(f.assignee || ''); if (f.view) setView(f.view); };
  const removeFilter = (name) => { const next = saved.filter((s) => s.name !== name); setSaved(next); storeSaved(next); };

  const LISTS = [
    ['mine', 'My tasks'], ['by_me', 'Assigned by me'], ['overdue', 'Overdue'],
    ...(isAdmin ? [['all', 'All tasks'], ['workload', 'Workload']] : []), ['archived', 'Archived'],
  ];
  const counts = tasks ? { open: tasks.filter((t) => !['done', 'cancelled'].includes(t.status)).length, overdue: tasks.filter((t) => t.overdue).length } : null;

  return (
    <KitPage
      title={title}
      maxWidth="max-w-7xl"
      description={counts ? <>{counts.open} open{counts.overdue ? <span className="text-body-medium text-text-destructive"> · {counts.overdue} overdue</span> : ''}</> : 'Give anyone a task with a deadline and a status.'}
      actions={(
        <>
          {isAdmin && (
            <Button variant="secondary" onClick={async () => { try { await tasksApi.runAuto(); setTick((n) => n + 1); } catch (e) { setErr(e.message); } }}
              title="Run the automatic-task rules now (they also run every 15 minutes)">
              Run automatic tasks
            </Button>
          )}
          <Button onClick={() => setCreating(true)}>+ New task</Button>
        </>
      )}
    >
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <PillTabList aria-label="Lists" className="w-max">
          {LISTS.map(([v, label]) => (
            <PillTab key={v} isSelected={list === v} onSelect={() => setList(v)}>{label}</PillTab>
          ))}
        </PillTabList>
      </div>

      {list !== 'workload' && (
        <div className="flex flex-wrap items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search tasks" aria-label="Search tasks" className={cx(FIELD, 'flex-1 sm:max-w-xs')} />
          <select value={priority} onChange={(e) => setPriority(e.target.value)} aria-label="Priority" className={FIELD}>
            <option value="">Any priority</option>
            {PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
          {assignee && <Button variant="secondary" size="small" trailingIcon={RiCloseLine} onClick={() => setAssignee('')}>One person</Button>}
          <SegmentedControl
            aria-label="View" className="ms-auto"
            selectedKeys={new Set([view])}
            onSelectionChange={(keys) => { const [v] = [...keys]; if (v) setView(String(v)); }}
          >
            {[['board', 'Board'], ['table', 'Table'], ['calendar', 'Calendar']].map(([v, label]) => (
              <SegmentedControlItem key={v} id={v}>{label}</SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
      )}

      {list !== 'workload' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {saved.map((f) => (
            <span key={f.name} className="inline-flex items-center gap-0.5 rounded-full bg-background-tertiary-default ps-2.5 text-caption-1-medium text-text-primary">
              <button type="button" onClick={() => applyFilter(f)} className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{f.name}</button>
              <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} onClick={() => removeFilter(f.name)} aria-label={`Remove ${f.name}`} />
            </span>
          ))}
          <Button variant="ghost" size="small" onClick={saveFilter}>Save this filter</Button>
        </div>
      )}

      {err && <div role="alert" className="rounded-2lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">{err}</div>}

      {list === 'workload' ? (
        <Workload onPick={(k) => { setAssignee(k); setList('all'); setView('table'); }} />
      ) : !tasks ? (
        <div className={CARD}>
          <span className="sr-only">Loading…</span>
          <table className={cx(TABLE, 'w-full')} aria-hidden><tbody><SkeletonRows columns={4} rows={4} /></tbody></table>
        </div>
      ) : view === 'board' && list !== 'archived' ? (
        <Board tasks={tasks} onOpen={openTask} onMove={moveTask} />
      ) : view === 'calendar' ? (
        <CalendarView tasks={tasks} onOpen={openTask} />
      ) : (
        <Table tasks={tasks} onOpen={openTask} sort={sort} setSort={setSort} />
      )}
      {tasks && !tasks.length && list !== 'workload' && (
        <div className={cx(CARD, 'border-dashed')}>
          <EmptyState message={list === 'mine' ? 'Nothing on your list.' : list === 'overdue' ? 'Nothing overdue.' : 'No tasks here.'} />
        </div>
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="New task">
        <TaskForm meKey={me?.key} onCancel={() => setCreating(false)} onCreated={(t) => { setCreating(false); setTick((n) => n + 1); if (t?.id) openTask(t.id); }} />
      </Modal>
      {openId && <TaskDrawer taskId={openId} me={me} role={role} onClose={closeTask} onChanged={() => setTick((n) => n + 1)} />}
    </KitPage>
  );
}
