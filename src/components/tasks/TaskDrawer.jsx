'use client';

/**
 * One task, opened: every field editable in place, checklist, comments with @mentions,
 * history, "Pick it up" for team tasks, archive (by whoever gave it, or Admin), and a
 * link that opens the record the task is about.
 * The kit's DetailDrawer since story 16.2 (BoardUI drawer, buttons and fields).
 */
import { useCallback, useEffect, useState } from 'react';
import { RiAttachment2, RiCloseLine } from '@remixicon/react';
import { tasksApi } from '@/lib/api/staff';
import DetailDrawer from '@/components/admin/kit/DetailDrawer';
import { FIELD, TEXTAREA } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { ProgressTrack } from '@/components/board/base/progress/progress';
import { cx } from '@/lib/board/cx';
import {
  ARCHIVED, AssigneePicker, ChoicePills, LINK_LABEL, PRIORITIES, PriorityChip, RECURRENCE_OPTIONS, STATUSES, StatusChip, fmtWhen,
  fromInputValue, priorityOf, statusOf, toInputValue, usePeople,
} from './taskUi';

/** Where a linked record opens, from this dashboard. */
export function linkHref(task, role) {
  if (!task?.link_type) return null;
  // Only https:// links or paths on this site (an old row could hold javascript:…).
  if (task.link_type === 'url') return /^(https?:\/\/|\/(?!\/))/i.test(String(task.link_url || '')) ? task.link_url : null;
  const base = ['operations'].includes(role) ? '/operations'
    : role === 'hr' ? '/hr' : role === 'marketing' ? '/marketing' : role === 'finance' ? '/finance'
      : role === 'psychologist' ? '/psychologist' : role === 'superadmin' ? '/admin' : '/admin';
  switch (task.link_type) {
    case 'lead': return ['operations', 'admin', 'superadmin'].includes(role) ? `${base}/leads?lead=${encodeURIComponent(task.link_id)}` : null;
    case 'session': case 'booking':
      if (role === 'psychologist') return '/psychologist/sessions';
      return ['operations', 'admin', 'superadmin'].includes(role) ? `${base}/bookings` : null;
    case 'client': return ['operations', 'admin', 'superadmin'].includes(role) ? `${base === '/operations' ? '/operations/clients' : '/admin/users'}` : null;
    case 'blog':
      if (role === 'psychologist' && task.template_key === 'blog_review') return `/psychologist/blog-review?task=${task.id}`;
      return ['marketing', 'admin', 'superadmin'].includes(role) ? `${role === 'marketing' ? '/marketing/blogs' : '/admin/blogs'}/${encodeURIComponent(task.link_id)}/edit` : null;
    case 'application': return ['hr', 'admin', 'superadmin'].includes(role) ? `${role === 'hr' ? '/hr' : '/admin'}/applications` : null;
    case 'person': return ['hr', 'admin', 'superadmin'].includes(role) ? `${role === 'hr' ? '/hr' : '/admin'}/people` : null;
    case 'payout': return ['finance', 'admin', 'superadmin'].includes(role) ? '/finance/payouts' : null;
    default: return null;
  }
}

const HISTORY_TEXT = {
  created: () => 'created the task',
  status: (e) => `changed status to ${statusOf(e.to_value).label}`,
  priority: (e) => `set priority to ${priorityOf(e.to_value).label}`,
  deadline: (e) => (e.to_value ? `set the deadline to ${fmtWhen(e.to_value)}` : 'removed the deadline'),
  assignee: () => 'gave the task to someone else',
  title: () => 'renamed the task',
  details: () => 'edited the details',
  checklist: () => 'updated the checklist',
  recurrence: (e) => (e.to_value ? 'made the task repeat' : 'stopped the task repeating'),
  link: () => 'changed what the task is linked to',
  claimed: () => 'picked up the task',
  comment: () => 'commented',
  attachment: (e) => `attached ${e.to_value?.name || 'a file'}`,
  attachment_removed: (e) => `removed ${e.to_value?.name || 'a file'}`,
};

export default function TaskDrawer({ taskId, me, role, onClose, onChanged }) {
  const { people, teams } = usePeople();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);
  const [comment, setComment] = useState('');
  const [mentions, setMentions] = useState([]);
  const [mentionPick, setMentionPick] = useState('');
  const [newItem, setNewItem] = useState('');
  const [tab, setTab] = useState('comments');
  const [files, setFiles] = useState(null);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    try { setData(await tasksApi.get(taskId)); setErr(''); } catch (e) { setErr(e.message); }
  }, [taskId]);
  useEffect(() => { load(); }, [load]);
  const loadFiles = useCallback(async () => {
    try { setFiles((await tasksApi.attachments(taskId)).attachments); } catch (_) { setFiles([]); }
  }, [taskId]);
  useEffect(() => { loadFiles(); }, [loadFiles]);
  const uploadFile = async (file) => {
    if (!file) return;
    setUploading(true); setErr('');
    try { setFiles((await tasksApi.uploadAttachment(taskId, file)).attachments); load(); } catch (e) { setErr(e.message); } finally { setUploading(false); }
  };
  const openFile = async (f) => {
    const w = window.open('', '_blank');
    try { const { url } = await tasksApi.openAttachment(taskId, f.id); if (w) w.location.href = url; else window.location.href = url; } catch (e) { if (w) w.close(); setErr(e.message); }
  };
  const removeFile = async (f) => {
    if (!window.confirm(`Remove ${f.name}?`)) return;
    try { setFiles((await tasksApi.removeAttachment(taskId, f.id)).attachments); load(); } catch (e) { setErr(e.message); }
  };
  // Escape, the backdrop and ✕ close the drawer (DetailDrawer). An Escape that reaches the
  // page with focus lost (the pressed button went away, e.g. "Mark done" while it saves)
  // closes it too, as the old drawer's window listener did.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const active = document.activeElement;
      if (active && active !== document.body) return;
      onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const task = data?.task;
  // Changes show at once; the save (about a second) runs behind and its answer replaces the
  // shown task. A refused save puts the task back and says why. History reloads after.
  const save = async (patch) => {
    setSaving(true); setErr('');
    const before = data?.task;
    setData((d) => (d?.task ? { ...d, task: { ...d.task, ...patch } } : d));
    try {
      const { task: t } = await tasksApi.update(taskId, patch);
      setData((d) => ({ ...d, task: t }));
      onChanged?.(t);
      load();
    } catch (e) {
      setData((d) => (d && before ? { ...d, task: before } : d));
      setErr(e.message);
    } finally { setSaving(false); }
  };

  const claim = async () => {
    try { const { task: t } = await tasksApi.claim(taskId); onChanged?.(t); load(); } catch (e) { setErr(e.message); }
  };

  const sendComment = async () => {
    if (!comment.trim()) return;
    const body = comment.trim();
    const sentMentions = mentions;
    // The comment appears straight away (marked "sending…") and the box clears; if the
    // server refuses it, the text comes back into the box.
    const tempId = `pending-${Date.now()}`;
    setData((d) => (d ? { ...d, comments: [...(d.comments || []), { id: tempId, body, authorName: 'You', created_at: new Date().toISOString(), pending: true }] } : d));
    setComment(''); setMentions([]);
    try {
      const out = await tasksApi.comment(taskId, body, sentMentions);
      load();
      // Need to know: only people who can see the task are told about a mention.
      const skipped = out?.skippedMentions || [];
      if (skipped.length) setErr(`${skipped.map((s) => s.name).join(', ')} can't see this task, so ${skipped.length > 1 ? 'they were' : 'it was'} not told. Give them the task or make a new one for them.`);
    } catch (e) {
      setData((d) => (d ? { ...d, comments: (d.comments || []).filter((c) => c.id !== tempId) } : d));
      setComment(body); setMentions(sentMentions);
      setErr(e.message);
    }
  };

  const addMention = (k) => {
    const o = [...people, ...teams].find((x) => x.key === k);
    if (!o) return;
    setComment((c) => `${c}${c && !c.endsWith(' ') ? ' ' : ''}@${o.name} `);
    setMentions((m) => (m.some((x) => x.type === o.type && x.id === o.id) ? m : [...m, { type: o.type, id: o.id }]));
    setMentionPick('');
  };

  const checklist = task?.checklist || [];
  const setChecklist = (list) => save({ checklist: list });
  const isCreator = task && task.creator?.key === me?.key;
  const canArchive = task && (me?.isAdmin || isCreator);
  const href = task ? linkHref(task, role) : null;
  const label = 'text-body-regular text-text-secondary';
  const sectionTitle = 'text-caption-1-medium uppercase tracking-wide text-text-secondary';
  const doneCount = checklist.filter((c) => c.done).length;

  return (
    <DetailDrawer
      isOpen
      onClose={onClose}
      title={task?.title || undefined}
      aria-label="Task"
      subtitle={`Task${saving ? ' · saving…' : ''}`}
      chips={task ? [
        <StatusChip key="s" status={task.status} />,
        <PriorityChip key="p" priority={task.priority} />,
        ...(task.overdue ? [<span key="o" className="inline-flex items-center rounded-md bg-status-rose-background px-1.5 py-1 text-caption-1-medium text-status-rose-text">Overdue</span>] : []),
      ] : undefined}
      primaryAction={task && task.status !== 'done' && task.status !== 'cancelled' ? { label: 'Mark done', onPress: () => save({ status: 'done' }) } : undefined}
      secondaryActions={task ? [
        task.status === 'cancelled'
          ? { id: 'restore', label: 'Restore', onPress: () => save({ status: 'todo' }) }
          : canArchive ? { id: 'archive', label: 'Archive', onPress: () => save({ status: 'cancelled' }) } : null,
      ] : []}
      isLoading={!task && !err}
      error={!task ? err : null}
      onRetry={load}
    >
      {task && (
        <>
          <label className="flex flex-col gap-1">
            <span className={sectionTitle}>Title</span>
            <input
              key={task.id + task.updated_at} defaultValue={task.title}
              onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== task.title) save({ title: v }); }}
              className={cx(FIELD, 'w-full text-body-semibold')}
            />
          </label>

          <div className="grid grid-cols-1 items-center gap-x-3 gap-y-3 sm:grid-cols-[110px_1fr]">
            <span className={label}>Status</span>
            <ChoicePills
              label="Status"
              options={[...STATUSES, ...(task.status === 'cancelled' ? [ARCHIVED] : [])]}
              value={task.status}
              disabledValues={['cancelled']}
              onChange={(v) => v !== task.status && save({ status: v })}
            />

            <span className={label}>Assigned to</span>
            <div className="min-w-0">
              <AssigneePicker value={task.assignee.key} onChange={(k) => { const [type, id] = k.split(':'); save({ assignee_type: type, assignee_id: id }); }} people={people} teams={teams} meKey={me?.key} compact />
              {task.assignee.type === 'team' && (
                <div className="mt-1 flex flex-wrap items-center gap-2 text-caption-1-regular text-text-secondary">
                  <span>{task.claimedBy ? <>Picked up by <strong className="text-text-primary">{task.claimedBy.name}</strong></> : 'Nobody has picked it up yet.'}</span>
                  {(!task.claimedBy || task.claimedBy.id !== me?.id) && (
                    <Button type="button" variant="ghost" size="xs" onClick={claim}>Pick it up</Button>
                  )}
                </div>
              )}
            </div>

            <span className={label}>Created by</span>
            <span className="text-body-regular text-text-primary">{task.creator.name} <span className="text-text-tertiary">· {fmtWhen(task.created_at)}</span></span>

            <span className={label}>Deadline</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                key={`d${task.updated_at}`} type={task.deadline_has_time ? 'datetime-local' : 'date'} aria-label="Deadline"
                defaultValue={toInputValue(task.deadline, task.deadline_has_time)}
                onChange={(e) => save({ deadline: fromInputValue(e.target.value, task.deadline_has_time) })}
                className={cx(FIELD, 'w-full max-w-[220px]')}
              />
              <label className="flex items-center gap-1 text-caption-1-regular text-text-secondary">
                <input type="checkbox" className="accent-accent-700" checked={task.deadline_has_time} onChange={(e) => save({ deadline_has_time: e.target.checked })} /> time
              </label>
            </div>

            <span className={label}>Priority</span>
            <ChoicePills label="Priority" options={PRIORITIES} value={task.priority} onChange={(v) => v !== task.priority && save({ priority: v })} />

            <span className={label}>Repeats</span>
            <select value={task.recurrence || ''} onChange={(e) => save({ recurrence: e.target.value || null })} aria-label="Repeats" className={cx(FIELD, 'w-full max-w-[220px]')}>
              {RECURRENCE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>

            {task.link_type && (
              <>
                <span className={label}>Linked to</span>
                <span className="text-body-regular">
                  {href ? <a href={href} className="font-medium text-accent-700 hover:underline">{task.link_label || LINK_LABEL[task.link_type]}</a>
                    : <span className="text-text-primary">{task.link_label || LINK_LABEL[task.link_type]}</span>}
                  <span className="ms-1 text-caption-1-regular text-text-tertiary">({LINK_LABEL[task.link_type]})</span>
                </span>
              </>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className={sectionTitle}>Details</span>
            <textarea
              key={`t${task.updated_at}`} defaultValue={task.details || ''} rows={4} placeholder="Add details — never clinical information"
              onBlur={(e) => { if ((e.target.value || '') !== (task.details || '')) save({ details: e.target.value }); }}
              className={cx(TEXTAREA, 'w-full')}
            />
          </label>

          <section className="flex flex-col gap-2" aria-label="Checklist">
            <div className={cx(sectionTitle, 'flex items-center justify-between')}>
              <span>Checklist</span>
              {checklist.length > 0 && <span className="normal-case tracking-normal">{doneCount}/{checklist.length} done</span>}
            </div>
            {checklist.length > 0 && <ProgressTrack size="sm" percentage={(doneCount / checklist.length) * 100} />}
            <ul className="flex flex-col gap-1">
              {checklist.map((c) => (
                <li key={c.id} className="group flex items-start gap-2 rounded-lg px-1 py-0.5 hover:bg-background-secondary-hover">
                  <input type="checkbox" checked={c.done} className="mt-1 accent-accent-700" aria-label={c.text} onChange={() => setChecklist(checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} />
                  <span className={cx('flex-1 text-body-regular', c.done ? 'text-text-tertiary line-through' : 'text-text-primary')}>{c.text}</span>
                  <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label="Remove step" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => setChecklist(checklist.filter((x) => x.id !== c.id))} />
                </li>
              ))}
            </ul>
            <form onSubmit={(e) => { e.preventDefault(); if (newItem.trim()) { setChecklist([...checklist, { id: Date.now().toString(36), text: newItem.trim(), done: false }]); setNewItem(''); } }} className="flex gap-2">
              <input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add a step" aria-label="Add a step" className={cx(FIELD, 'w-full')} />
              <Button type="submit" variant="secondary">Add</Button>
            </form>
          </section>

          <section className="flex flex-col gap-2" aria-label="Files">
            <div className={cx(sectionTitle, 'flex items-center justify-between')}>
              <span>Files</span>
              <label className={cx('cursor-pointer text-caption-1-medium normal-case tracking-normal text-accent-700 hover:underline focus-within:ring-2 focus-within:ring-border-focus-ring', uploading && 'pointer-events-none opacity-50')}>
                {uploading ? 'Uploading…' : '+ Attach a file'}
                <input type="file" className="sr-only" disabled={uploading} accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt"
                  onChange={(e) => { uploadFile(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            </div>
            {files === null ? <div className="text-caption-1-regular text-text-tertiary">Loading…</div> : files.length ? (
              <ul className="flex flex-col gap-1">
                {files.map((f) => (
                  <li key={f.id} className="group flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-background-secondary-hover">
                    <RiAttachment2 className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
                    <button type="button" onClick={() => openFile(f)} className="min-w-0 flex-1 truncate text-start text-body-regular text-accent-700 hover:underline">{f.name}</button>
                    {f.size ? <span className="shrink-0 text-caption-1-regular text-text-tertiary">{Math.max(1, Math.round(f.size / 1024))} KB</span> : null}
                    <Button variant="ghost" size="xs" iconOnly leadingIcon={RiCloseLine} aria-label={`Remove ${f.name}`} className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => removeFile(f)} />
                  </li>
                ))}
              </ul>
            ) : <div className="text-caption-1-regular text-text-tertiary">No files. Up to 15 MB each — never clinical notes.</div>}
          </section>

          <section className="flex flex-col gap-3 border-t border-separator-border pt-4">
            <div className="flex gap-1">
              {['comments', 'history'].map((t) => (
                <Button key={t} type="button" size="small" variant={tab === t ? 'secondary' : 'ghost'} aria-pressed={tab === t} onClick={() => setTab(t)}>
                  {t === 'comments' ? `Comments (${data.comments.length})` : 'History'}
                </Button>
              ))}
            </div>
            {tab === 'comments' ? (
              <div className="flex flex-col gap-3">
                {data.comments.map((c) => (
                  <div key={c.id} className="rounded-xl bg-background-secondary-default px-3 py-2">
                    <div className="text-caption-1-regular text-text-secondary"><strong className="text-text-primary">{c.authorName}</strong> · {c.pending ? 'sending…' : fmtWhen(c.created_at)}</div>
                    <div className="mt-0.5 whitespace-pre-wrap text-body-regular text-text-primary">{c.body}</div>
                  </div>
                ))}
                {!data.comments.length && <div className="text-body-regular text-text-tertiary">No comments yet.</div>}
                <div className="flex flex-col gap-2">
                  <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} placeholder="Write a comment…" aria-label="Write a comment…" className={cx(TEXTAREA, 'w-full')}
                    onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendComment(); }} />
                  <div className="flex items-center gap-2">
                    <div className="w-44">
                      <AssigneePicker value={mentionPick} onChange={addMention} people={people} teams={teams} placeholder="@ Mention…" compact />
                    </div>
                    <Button type="button" size="small" className="ms-auto" onClick={sendComment} disabled={!comment.trim()}>Comment</Button>
                  </div>
                </div>
              </div>
            ) : (
              <ol className="flex flex-col gap-2">
                {data.history.map((e) => (
                  <li key={e.id} className="text-caption-1-regular text-text-secondary">
                    <strong className="text-text-primary">{e.actorName}</strong> {(HISTORY_TEXT[e.action] || (() => e.action))(e)} · <span className="text-text-tertiary">{fmtWhen(e.created_at)}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {err && <div role="alert" className="text-body-regular text-text-destructive">{err}</div>}
        </>
      )}
    </DetailDrawer>
  );
}
