'use client';

/**
 * The "today" lists, shared by Operations → Today (OpsToday) and the admin
 * Home queue (src/components/admin/home/): today's sessions, leads to call,
 * and (optionally) overdue tasks. One request each when the page mounts; no
 * polling.
 *
 *   const { sessions, leads, tasks, errors, today } = useTodayData({ tasks: true });
 *
 * - sessions: today's sessions (IST), unsorted, or null while loading.
 *   GET /admin/sessions/all?date=<today> (cancelled ones are left out there).
 * - leads: leads waiting too long, due a follow-up, or still new, or null.
 *   GET /leads (not under /api/admin, so outside the admin rate limit).
 * - tasks: overdue tasks (GET /tasks?view=overdue), or null; [] when not asked for.
 * - errors: { sessions?, leads?, tasks? } messages for the parts that failed.
 */
import { useEffect, useState } from 'react';
import { leadsApi, staffFetch, tasksApi } from '@/lib/api/staff';

/** Today's date in IST, YYYY-MM-DD. */
export const istToday = (now = Date.now()) => new Date(now + 330 * 60000).toISOString().slice(0, 10);

/** A lead that wants a call: waiting 2 h+, follow-up due, or still new. */
export const wantsCall = (lead) => Boolean(lead?.waitingTooLong || lead?.followUpDue || lead?.stage === 'new');

/** Session rows out of a /admin/sessions/all answer, for one IST day. */
export function sessionsOf(data, day) {
  const list = data?.sessions || data?.data?.sessions || data || [];
  return Array.isArray(list) ? list.filter((s) => s?.scheduled_date === day) : [];
}

export default function useTodayData({ tasks: withTasks = true } = {}) {
  const [today] = useState(() => istToday());
  const [sessions, setSessions] = useState(null);
  const [leads, setLeads] = useState(null);
  const [tasks, setTasks] = useState(withTasks ? null : []);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let alive = true;
    const fail = (key, set) => (e) => {
      if (!alive) return;
      set([]);
      setErrors((x) => ({ ...x, [key]: e?.message || 'Couldn’t load this.' }));
    };
    staffFetch('/admin/sessions/all', { query: { date: today, limit: 100, page: 1 } })
      .then((d) => alive && setSessions(sessionsOf(d, today)))
      .catch(fail('sessions', setSessions));
    leadsApi
      .list({})
      .then((d) => alive && setLeads((d?.leads || []).filter(wantsCall)))
      .catch(fail('leads', setLeads));
    if (withTasks) {
      tasksApi
        .list({ view: 'overdue' })
        .then((d) => alive && setTasks(d?.tasks || []))
        .catch(fail('tasks', setTasks));
    }
    return () => {
      alive = false;
    };
  }, [today, withTasks]);

  return { today, sessions, leads, tasks, errors };
}
