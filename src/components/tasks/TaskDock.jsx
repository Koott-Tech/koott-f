'use client';

/**
 * On every dashboard page: the task notifications bell, quick add ("+ Task", one line
 * from anywhere) and "Report a problem" (a task for the developers with this page's
 * link filled in). Opening a notification goes to this dashboard's Tasks page.
 *
 * inline: three small icons for a dashboard's top bar (the notifications drop down under
 * the bell), so nothing floats over tables.
 * Without inline it floats bottom-right (kept for any page that has no top bar).
 * BoardUI parts since story 16.2: ghost icon buttons, the Dropdown panel for
 * notifications, Modal windows, toasts for "Task created." and the report.
 * only='phone' | 'laptop': this copy is active only below / from 1024px wide, so a layout
 * with a phone bar and a laptop bar polls once and opens one quick-add window.
 */
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { RiAddLine, RiAlertLine, RiNotification3Line } from '@remixicon/react';
import { useAuth } from '@/contexts/AuthContext';
import { tasksApi } from '@/lib/api/staff';
import { useVisiblePoll } from '@/lib/useVisiblePoll';
import { TASKS_PATH_BY_ROLE } from '@/lib/staffRoles';
import { FIELD, TEXTAREA } from '@/components/admin/kit/pageUi';
import { Button } from '@/components/board/base/buttons/button';
import { Dropdown, DropdownPopover, DropdownTrigger } from '@/components/board/base/dropdown/dropdown';
import { toast } from '@/components/board/base/toast/toast';
import { cx } from '@/lib/board/cx';
import { Modal, TaskForm, fmtWhen } from './taskUi';

const KIND_ICON = { assigned: '📌', comment: '💬', mention: '@', status: '↻', due_today: '⏰', due_tomorrow: '🗓️', overdue: '⚠️' };

export default function TaskDock({ bottom = 16, inline = false, only = null }) {
  const { user, isAuthenticated } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(null);
  const [unread, setUnread] = useState(0);
  const [adding, setAdding] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [report, setReport] = useState({ summary: '', details: '', priority: 'high' });
  const [reportState, setReportState] = useState('');
  const [fits, setFits] = useState(!only);
  useEffect(() => {
    if (!only) return undefined;
    const mq = window.matchMedia('(min-width: 1024px)');
    const update = () => setFits(only === 'laptop' ? mq.matches : !mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [only]);
  const signedIn = (typeof isAuthenticated === 'function' ? isAuthenticated() : Boolean(user)) && fits;
  const tasksPath = TASKS_PATH_BY_ROLE[user?.role] || null;
  const meKey = user ? `${user.role === 'psychologist' ? 'psychologist' : 'user'}:${user.id}` : null;

  const load = useCallback(async () => {
    try { const d = await tasksApi.notifications(); setNotes(d.notifications); setUnread(d.unread); } catch (_) { /* tables not ready, or signed out */ }
  }, []);
  useEffect(() => {
    if (!signedIn || !tasksPath) return undefined;
    load();
    return undefined;
  }, [signedIn, tasksPath, load]);
  // The bell: every minute while the tab is visible (not in background tabs).
  useVisiblePoll(load, 60000, Boolean(signedIn && tasksPath));
  // Quick add from the keyboard: press "t" outside a field (like Notion's shortcuts).
  useEffect(() => {
    if (!signedIn || !tasksPath) return undefined;
    const onKey = (e) => {
      if (e.key !== 't' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault(); setAdding(true);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [signedIn, tasksPath]);

  if (!signedIn || !tasksPath) return null;

  const openNote = async (n) => {
    if (!n.read_at) { tasksApi.markRead([n.id]).catch(() => {}); setUnread((u) => Math.max(0, u - 1)); }
    window.location.href = `${tasksPath}?task=${n.task_id}`;
  };
  const sendReport = async (e) => {
    e.preventDefault();
    if (!report.summary.trim()) return;
    setReportState('sending');
    try {
      await tasksApi.report({ ...report, page: window.location.href, userAgent: navigator.userAgent });
      setReporting(false); setReport({ summary: '', details: '', priority: 'high' }); setReportState('');
      toast.success('Thanks — the developers have it as a task.', { duration: 3500 });
    } catch (err) { setReportState(err.message); }
  };

  const iconBtn = cx(
    'relative inline-flex shrink-0 cursor-pointer items-center justify-center rounded-2lg outline-none transition-colors duration-150 ease focus-visible:ring-2 focus-visible:ring-border-focus-ring',
    inline ? 'size-9 text-foreground-icon-secondary hover:bg-background-secondary-hover hover:text-foreground-icon-primary'
      : 'size-11 rounded-full border border-border-button-default bg-background-primary-default text-foreground-icon-primary shadow-sm hover:bg-background-primary-hover',
  );
  return (
    <>
      <div className={inline ? 'relative flex items-center print:hidden' : 'fixed end-4 z-[90] flex flex-col items-end gap-2 print:hidden'} style={inline ? undefined : { bottom }}>
        <div className={inline ? 'flex gap-0.5' : 'flex gap-2'}>
          <button type="button" onClick={() => setReporting(true)} className={iconBtn} title="Report a problem" aria-label="Report a problem">
            <RiAlertLine className="size-5" aria-hidden />
          </button>
          <button type="button" onClick={() => setAdding(true)} className={iconBtn} title="Quick add a task (press T)" aria-label="Quick add a task" aria-keyshortcuts="T">
            <RiAddLine className="size-5" aria-hidden />
          </button>
          <Dropdown isOpen={open} onOpenChange={(o) => { setOpen(o); if (o) load(); }}>
            <DropdownTrigger className={iconBtn} data-tour="notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}>
              <RiNotification3Line className="size-5" aria-hidden />
              {unread > 0 && <span className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-button-danger px-1 text-[10px] font-bold text-text-white">{unread > 99 ? '99+' : unread}</span>}
            </DropdownTrigger>
            <DropdownPopover aria-label="Notifications" placement="bottom end" className="w-[min(94vw,360px)] p-0" dialogClassName="gap-0">
              <div className="flex items-center justify-between border-b border-separator-border px-4 py-2.5">
                <span className="text-body-semibold text-text-primary">Notifications</span>
                <span className="flex items-center gap-3">
                  {unread > 0 && <Button variant="ghost" size="xs" onClick={async () => { await tasksApi.markRead().catch(() => {}); load(); }}>Mark all read</Button>}
                  <a href={tasksPath} className="text-caption-1-medium text-accent-700 hover:underline">All tasks</a>
                </span>
              </div>
              <div className="max-h-[50vh] overflow-y-auto">
                {(notes || []).map((n) => (
                  <button key={n.id} type="button" onClick={() => openNote(n)} className={cx('flex w-full gap-3 border-b border-separator-border px-4 py-2.5 text-start outline-none last:border-0 hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring', !n.read_at && 'bg-background-secondary-default')}>
                    <span className="mt-0.5 w-5 shrink-0 text-center text-body-regular" aria-hidden>{KIND_ICON[n.kind] || '•'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body-regular text-text-primary">{n.task?.title || 'Task'}</span>
                      <span className="block text-caption-1-regular text-text-secondary">{n.message} · {fmtWhen(n.created_at)}</span>
                    </span>
                    {!n.read_at && <span className="mt-2 size-2 shrink-0 rounded-full bg-accent-700" aria-label="Unread" />}
                  </button>
                ))}
                {notes && !notes.length && <div className="px-4 py-6 text-center text-body-regular text-text-secondary">You&apos;re all caught up.</div>}
                {!notes && <div className="px-4 py-6 text-center text-body-regular text-text-secondary">Loading…</div>}
              </div>
            </DropdownPopover>
          </Dropdown>
        </div>
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Quick add a task">
        <TaskForm
          meKey={meKey}
          onCancel={() => setAdding(false)}
          onCreated={() => { setAdding(false); toast.success('Task created.', { duration: 2500 }); if (pathname === tasksPath) window.dispatchEvent(new Event('koott:tasks-changed')); }}
        />
      </Modal>

      <Modal open={reporting} onClose={() => setReporting(false)} title="Report a problem">
        <form onSubmit={sendReport} className="flex flex-col gap-3">
          <div className="text-body-regular text-text-secondary">This creates a task for the developers with this page&apos;s link.</div>
          <input autoFocus value={report.summary} onChange={(e) => setReport({ ...report, summary: e.target.value })} maxLength={200} placeholder="What went wrong, in one line"
            aria-label="What went wrong, in one line" className={cx(FIELD, 'w-full')} />
          <textarea value={report.details} onChange={(e) => setReport({ ...report, details: e.target.value })} rows={4} placeholder="What did you do, and what did you expect? (no client details)"
            aria-label="What did you do, and what did you expect? (no client details)" className={cx(TEXTAREA, 'w-full')} />
          <div className="flex items-center gap-2">
            <select value={report.priority} onChange={(e) => setReport({ ...report, priority: e.target.value })} aria-label="How urgent" className={FIELD}>
              <option value="urgent">Blocking my work</option>
              <option value="high">Important</option>
              <option value="normal">Can wait</option>
            </select>
            <Button type="submit" className="ms-auto" disabled={reportState === 'sending' || !report.summary.trim()}>
              {reportState === 'sending' ? 'Sending…' : 'Send'}
            </Button>
          </div>
          {reportState && reportState !== 'sending' && <div role="alert" className="text-body-regular text-text-destructive">{reportState}</div>}
        </form>
      </Modal>
    </>
  );
}
