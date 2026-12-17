'use client';

/**
 * Shared bits of the Tasks UI: labels and colours, dates, the person/team picker and
 * the new-task form (used by quick add, the Tasks page and "Report a problem").
 * On BoardUI parts since story 16.2: Chip, Button, Dropdown and Modal from
 * board/base, the kit's field styles, status-* colours.
 */
import { useEffect, useMemo, useState } from 'react';
import { tasksApi } from '@/lib/api/staff';
import { Chip as BoardChip } from '@/components/board/base/badges/chip';
import { Button } from '@/components/board/base/buttons/button';
import { Dropdown, DropdownItem, DropdownPopover, DropdownTrigger } from '@/components/board/base/dropdown/dropdown';
import { Modal as BoardModal, ModalBody, ModalHeader } from '@/components/board/base/modal/modal';
import { FIELD, LABEL, TEXTAREA } from '@/components/admin/kit/pageUi';
import { cx } from '@/lib/board/cx';

// color: the BoardUI Chip colour; dot: the column's mark on the board.
export const STATUSES = [
  { value: 'todo', label: 'To do', color: 'neutral', dot: 'bg-foreground-icon-tertiary' },
  { value: 'in_progress', label: 'In progress', color: 'blue', dot: 'bg-status-blue-text' },
  { value: 'waiting', label: 'Waiting', color: 'yellow', dot: 'bg-status-yellow-text' },
  { value: 'done', label: 'Done', color: 'lime', dot: 'bg-status-lime-text' },
];
export const ARCHIVED = { value: 'cancelled', label: 'Archived', color: 'soft', dot: 'bg-foreground-icon-tertiary' };
export const statusOf = (v) => STATUSES.find((s) => s.value === v) || ARCHIVED;

export const PRIORITIES = [
  { value: 'urgent', label: 'Urgent', color: 'rose' },
  { value: 'high', label: 'High', color: 'orange' },
  { value: 'normal', label: 'Normal', color: 'neutral' },
  { value: 'low', label: 'Low', color: 'soft' },
];
export const priorityOf = (v) => PRIORITIES.find((p) => p.value === v) || PRIORITIES[2];
export const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };

export const LINK_LABEL = {
  session: 'Session', client: 'Client', lead: 'Lead', therapist: 'Therapist', blog: 'Blog post', page: 'Page',
  booking: 'Booking', payout: 'Payout', application: 'Application', person: 'Person', url: 'Link',
};

const IST = 'Asia/Kolkata';
export function fmtDeadline(task) {
  if (!task?.deadline) return '';
  const d = new Date(task.deadline);
  const day = d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
  return task.deadline_has_time ? `${day}, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: IST })}` : day;
}
export const fmtWhen = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: IST }) : '');

/** <input type=date/datetime-local> value ↔ ISO (IST) */
export function toInputValue(iso, withTime) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 330 * 60000);
  const s = d.toISOString();
  return withTime ? s.slice(0, 16) : s.slice(0, 10);
}
export function fromInputValue(v, withTime) {
  if (!v) return null;
  return withTime ? new Date(`${v}:00+05:30`).toISOString() : new Date(`${v}T18:00:00+05:30`).toISOString();
}

export function Chip({ color = 'neutral', className = '', children }) {
  return <BoardChip variant="caption" color={color} className={cx('gap-1', className)}>{children}</BoardChip>;
}
export function StatusChip({ status }) {
  const s = statusOf(status);
  return <Chip color={s.color}><span className={cx('size-1.5 rounded-full', s.dot)} aria-hidden />{s.label}</Chip>;
}
export function PriorityChip({ priority }) {
  const p = priorityOf(priority);
  return <Chip color={p.color}>{p.label}</Chip>;
}

/** A row of choices (status, priority) as small toggle pills; the chosen one is filled. */
export function ChoicePills({ options, value, onChange, disabledValues = [], label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button
            key={o.value} type="button" aria-pressed={on} disabled={disabledValues.includes(o.value)}
            onClick={() => onChange(o.value)}
            className={cx(
              'inline-flex h-7 items-center rounded-full px-2.5 text-caption-1-medium outline-none transition-colors duration-150 ease',
              'focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:cursor-not-allowed disabled:opacity-60',
              on ? 'bg-button-primary text-text-white' : cx(CHIP_TONE[o.color] || CHIP_TONE.neutral, 'hover:opacity-80'),
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
const CHIP_TONE = {
  neutral: 'bg-background-tertiary-default text-text-secondary',
  soft: 'bg-background-secondary-default text-text-secondary',
  rose: 'bg-status-rose-background text-status-rose-text',
  orange: 'bg-status-orange-background text-status-orange-text',
  blue: 'bg-status-blue-background text-status-blue-text',
  yellow: 'bg-status-yellow-background text-status-yellow-text',
  lime: 'bg-status-lime-background text-status-lime-text',
};

/** People and teams to give tasks to (loaded once per page). */
let peopleCache = null;
export function usePeople() {
  const [data, setData] = useState(peopleCache);
  const [error, setError] = useState('');
  useEffect(() => {
    if (peopleCache) return;
    tasksApi.people().then((d) => { peopleCache = d; setData(d); }).catch((e) => setError(e.message));
  }, []);
  return { people: data?.people || [], teams: data?.teams || [], templates: data?.templates || [], error, loaded: Boolean(data) };
}

/** Searchable picker for a person or a team. value = 'user:<id>' | 'psychologist:<id>' | 'team:<id>' */
export function AssigneePicker({ value, onChange, people, teams, meKey, placeholder = 'Give it to…', allowTeams = true, compact = false }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const all = useMemo(() => [
    ...(allowTeams ? teams.map((t) => ({ ...t, label: `${t.name} team`, sub: 'Team — any member can pick it up' })) : []),
    ...people.map((p) => ({ ...p, label: p.key === meKey ? `${p.name} (me)` : p.name, sub: [p.roleLabel, ...(p.teams || []).map((t) => t.name)].filter(Boolean).join(' · ') })),
  ], [people, teams, meKey, allowTeams]);
  const shown = all.filter((o) => !q || `${o.label} ${o.sub}`.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  const current = all.find((o) => o.key === value);
  const pick = (k) => { onChange(k); setOpen(false); setQ(''); };
  return (
    <Dropdown isOpen={open} onOpenChange={setOpen}>
      <DropdownTrigger className={cx(FIELD, 'flex w-full items-center text-start', compact && 'h-8 text-caption-1-regular')}>
        {current ? <span className="truncate text-text-primary">{current.label}</span> : <span className="truncate text-text-tertiary">{placeholder}</span>}
      </DropdownTrigger>
      <DropdownPopover aria-label={placeholder} className="w-[min(92vw,280px)]">
        <input
          autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search people or teams"
          aria-label="Search people or teams" className={cx(FIELD, 'mb-1 w-full')}
        />
        <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
          {meKey && !q && (
            <DropdownItem onSelect={() => pick(meKey)}><span className="text-body-medium text-text-primary">Me</span></DropdownItem>
          )}
          {shown.map((o) => (
            <DropdownItem key={o.key} selected={o.key === value} onSelect={() => pick(o.key)}>
              <span className="flex min-w-0 flex-col text-start">
                <span className="truncate text-body-regular text-text-primary">{o.label}</span>
                {o.sub && <span className="truncate text-caption-1-regular text-text-secondary">{o.sub}</span>}
              </span>
            </DropdownItem>
          ))}
          {!shown.length && <div className="px-2 py-2 text-body-regular text-text-secondary">Nobody matches.</div>}
        </div>
      </DropdownPopover>
    </Dropdown>
  );
}

const splitKey = (k) => { const [type, id] = String(k || '').split(':'); return { type, id }; };

export const RECURRENCE_OPTIONS = [
  ['', 'Does not repeat'], ['weekly:1', 'Every Monday'], ['weekly:5', 'Every Friday'],
  ['monthly:1', 'Monthly on the 1st'], ['monthly:15', 'Monthly on the 15th'],
];

/**
 * New task form. `preset` can carry title, link_*, assignee key, details.
 * onCreated(task) after saving.
 */
export function TaskForm({ preset = {}, meKey, onCreated, onCancel, autoFocus = true }) {
  const { people, teams, templates, error: peopleErr } = usePeople();
  const [title, setTitle] = useState(preset.title || '');
  const [assignee, setAssignee] = useState(preset.assignee || meKey || '');
  const [withTime, setWithTime] = useState(false);
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState(preset.priority || 'normal');
  const [details, setDetails] = useState(preset.details || '');
  const [template, setTemplate] = useState('');
  const [recurrence, setRecurrence] = useState('');
  const [more, setMore] = useState(Boolean(preset.details));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (!assignee && meKey) setAssignee(meKey); }, [meKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e?.preventDefault();
    if (!title.trim() && !template) { setErr('Write what needs doing.'); return; }
    if (!assignee) { setErr('Pick who it is for.'); return; }
    setBusy(true); setErr('');
    try {
      const a = splitKey(assignee);
      const { task } = await tasksApi.create({
        title: title.trim() || undefined, assignee_type: a.type, assignee_id: a.id,
        deadline: fromInputValue(deadline, withTime), deadline_has_time: withTime && Boolean(deadline),
        priority, details: details || undefined, template_key: template || undefined, recurrence: recurrence || undefined,
        link_type: preset.link_type, link_id: preset.link_id, link_label: preset.link_label, link_url: preset.link_url,
      });
      onCreated?.(task);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const placeholder = template ? 'Title (optional — the template has one)' : 'What needs doing? e.g. Reschedule client K-1042';
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <input
        autoFocus={autoFocus} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300}
        placeholder={placeholder} aria-label={placeholder} className={cx(FIELD, 'w-full')}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className={LABEL}>For</span>
          <AssigneePicker value={assignee} onChange={setAssignee} people={people} teams={teams} meKey={meKey} />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className={cx(LABEL, 'flex items-center justify-between')}>
            Deadline
            <label className="flex items-center gap-1 text-caption-1-regular text-text-secondary">
              <input type="checkbox" className="accent-accent-700" checked={withTime} onChange={(e) => { setWithTime(e.target.checked); setDeadline(''); }} /> time
            </label>
          </span>
          <input type={withTime ? 'datetime-local' : 'date'} value={deadline} onChange={(e) => setDeadline(e.target.value)} aria-label="Deadline" className={cx(FIELD, 'w-full')} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <ChoicePills options={PRIORITIES} value={priority} onChange={setPriority} label="Priority" />
        {!more && <Button type="button" variant="ghost" size="small" className="ms-auto" onClick={() => setMore(true)}>More options</Button>}
      </div>
      {more && (
        <div className="flex flex-col gap-2">
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} placeholder="Details (no clinical information)" aria-label="Details" className={cx(TEXTAREA, 'w-full')} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select value={template} onChange={(e) => setTemplate(e.target.value)} aria-label="Checklist template" className={cx(FIELD, 'w-full')}>
              <option value="">No checklist template</option>
              {templates.map((t) => <option key={t.key} value={t.key}>{t.title} ({t.steps} steps)</option>)}
            </select>
            <select value={recurrence} onChange={(e) => setRecurrence(e.target.value)} aria-label="Repeats" className={cx(FIELD, 'w-full')}>
              {RECURRENCE_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
            </select>
          </div>
        </div>
      )}
      {preset.link_label && <div className="text-caption-1-regular text-text-secondary">Linked to: <strong className="text-text-primary">{preset.link_label}</strong></div>}
      {(err || peopleErr) && <div role="alert" className="text-body-regular text-text-destructive">{err || peopleErr}</div>}
      <div className="flex justify-end gap-2 pt-1">
        {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create task'}</Button>
      </div>
    </form>
  );
}

/**
 * A modal with a title (BoardUI Modal): the new-task, quick-add, report,
 * refund and safety windows. Escape, the backdrop and ✕ close it.
 */
export function Modal({ open, onClose, title, children, wide = false }) {
  return (
    <BoardModal isOpen={Boolean(open)} onOpenChange={(o) => { if (!o) onClose?.(); }} size={wide ? 'xl' : 'md'}>
      <ModalHeader title={title} />
      <ModalBody>{children}</ModalBody>
    </BoardModal>
  );
}
