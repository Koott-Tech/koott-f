'use client';

/**
 * Operations → Client timeline: pick a client and see, newest first, where they came
 * from (lead source), every booking and session, payments and the tasks about them.
 * No clinical notes — dates, statuses and amounts only.
 * On the BoardUI kit since story 16.2 (KitPage, fields, chips, status colours).
 */
import { useEffect, useState } from 'react';
import { staffFetch } from '@/lib/api/staff';
import { fmtWhen } from '@/components/tasks/taskUi';
import EmptyState from '@/components/admin/kit/EmptyState';
import { CARD, FIELD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { ButtonLink } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { cx } from '@/lib/board/cx';
import { CameFromBox } from './CameFrom';

const ICON = { lead: '🧲', session: '🗓️', payment: '₹', task: '☑', account: '👤' };
const TONE = { lead: 'bg-status-cyan-background text-status-cyan-text', session: 'bg-accent-50 text-accent-700', payment: 'bg-status-lime-background text-status-lime-text', task: 'bg-status-yellow-background text-status-yellow-text', account: 'bg-background-tertiary-default text-text-secondary' };

export default function ClientTimeline({ base = '/operations' }) {
  const [q, setQ] = useState('');
  const [matches, setMatches] = useState([]);
  const [clientId, setClientId] = useState(null);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    try { const id = new URLSearchParams(window.location.search).get('client'); if (id) setClientId(id); } catch (_) { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!q.trim()) { setMatches([]); return undefined; }
    const t = setTimeout(() => {
      staffFetch('/admin/users', { query: { search: q.trim(), limit: 10, page: 1 } })
        .then((d) => setMatches((d.users || []).filter((u) => (u.role || 'client') === 'client')))
        .catch((e) => setErr(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  useEffect(() => {
    if (!clientId) return;
    setData(null); setErr('');
    staffFetch(`/leads/client-timeline/${clientId}`).then(setData).catch((e) => setErr(e.message));
    try { const u = new URL(window.location.href); u.searchParams.set('client', clientId); window.history.replaceState(null, '', u); } catch (_) { /* ignore */ }
  }, [clientId]);

  const nameOf = (u) => u.name || [u.profile?.first_name, u.profile?.last_name].filter(Boolean).join(' ') || u.email;

  return (
    <KitPage title="Client timeline" maxWidth="max-w-4xl">
      <div className="relative">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a client by name, email or phone"
          aria-label="Search a client by name, email or phone" className={cx(FIELD, 'w-full')} />
        {matches.length > 0 && (
          <div className="absolute z-20 mt-1 w-full rounded-2xl border border-border-button-default bg-background-primary-default p-1 shadow-dropdown">
            {matches.map((u) => (
              <button key={u.id} type="button" onClick={() => { setClientId(u.id); setQ(''); setMatches([]); }} className="block w-full rounded-2lg px-3 py-2 text-start outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                <span className="block text-body-regular text-text-primary">{nameOf(u)}</span>
                <span className="block text-caption-1-regular text-text-secondary">{u.email}{u.profile?.phone_number ? ` · ${u.profile.phone_number}` : ''}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {err && <div role="alert" className="rounded-2lg bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">{err}</div>}
      {!clientId && !err && <div className={cx(CARD, 'border-dashed')}><EmptyState message="Search for a client to see their timeline." /></div>}
      {clientId && !data && !err && <PageSpinner label="Loading…" className="py-10" />}
      {data && (
        <>
          <div className={cx(CARD, 'p-4')}>
            <div className="text-title-3-semibold text-text-primary">{data.client.name}</div>
            <div className="text-body-regular text-text-secondary">{[data.client.email, data.client.phone].filter(Boolean).join(' · ')}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Chip variant="caption" color="cyan">{data.counts.sessions} sessions</Chip>
              <Chip variant="caption" color="lime">{data.counts.payments} paid</Chip>
              <Chip variant="caption" color="yellow">{data.counts.tasks} tasks</Chip>
              {data.client.phone && <ButtonLink variant="secondary" size="small" href={`https://wa.me/${String(data.client.phone).replace(/\D/g, '')}`} target="_blank" rel="noreferrer">WhatsApp</ButtonLink>}
              {data.client.phone && <ButtonLink size="small" href={`tel:${data.client.phone}`}>Call</ButtonLink>}
            </div>
            <div className="mt-3"><CameFromBox a={data.attribution} /></div>
          </div>
          <ol className="relative ms-3 space-y-3 border-s border-separator-border ps-5">
            {data.events.map((e, i) => (
              <li key={i} className="relative">
                <span className={`absolute -start-[31px] flex size-6 items-center justify-center rounded-full text-[11px] ${TONE[e.kind]}`} aria-hidden>{ICON[e.kind]}</span>
                <div className={cx(CARD, 'px-3 py-2')}>
                  <div className="text-body-regular text-text-primary">
                    {e.kind === 'task' && e.id ? <a href={`${base}/tasks?task=${e.id}`} className="hover:underline">{e.text}</a> : e.text}
                  </div>
                  <div className="text-caption-1-regular text-text-secondary">{fmtWhen(e.at)}{e.detail ? ` · ${e.detail}` : ''}</div>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </KitPage>
  );
}
