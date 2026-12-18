'use client';

/**
 * Where a lead or client came from — Instagram, Facebook ads, Google search, direct… —
 * from Koott's own first-party tracking (backend utils/attribution.js).
 *   <CameFromChip a={attribution} />  a small tag for lists
 *   <CameFromBox a={attribution} />   the details (first visit, the visit that booked, campaign)
 */
import { useEffect, useState } from 'react';
import { staffFetch } from '@/lib/api/staff';

// Channel → BoardUI status colours (story 16.2).
const TONE = {
  paid_social: 'bg-status-purple-background text-status-purple-text',
  organic_social: 'bg-status-rose-background text-status-rose-text',
  paid_search: 'bg-status-yellow-background text-status-yellow-text',
  organic_search: 'bg-status-cyan-background text-status-cyan-text',
  whatsapp: 'bg-status-lime-background text-status-lime-text',
  ai_platform: 'bg-accent-50 text-accent-800',
  direct: 'bg-background-tertiary-default text-text-secondary',
};
const short = (label) => String(label || '').replace(/ \(typed the address or a saved link\)$/, '');
const FROM = { booking: 'tracked when they booked', phone: 'tracked when they verified their phone', 'contact form': 'tracked with the contact form' };

export function CameFromChip({ a }) {
  if (!a?.label) return null;
  return (
    <span title={`Came from: ${a.label}`} className={`inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-caption-2-semibold ${TONE[a.firstChannel] || TONE.direct}`}>
      {short(a.label)}
    </span>
  );
}

export function CameFromBox({ a, loading = false }) {
  return (
    <div className="rounded-xl border border-separator-border bg-background-full p-3">
      <div className="text-caption-1-medium uppercase tracking-wide text-text-secondary">Came from</div>
      {loading ? <p className="mt-1 text-body-regular text-text-tertiary">Loading…</p>
        : !a?.label ? <p className="mt-1 text-body-regular text-text-secondary">Not known — they reached us before tracking, by phone, or with tracking blocked.</p>
          : (
            <dl className="mt-1 space-y-1 text-body-regular text-text-secondary">
              <div className="flex flex-wrap items-center gap-2">
                <dt className="sr-only">First found us</dt>
                <dd className="flex flex-wrap items-center gap-2"><span className="font-semibold text-text-primary">{a.first || a.label}</span><CameFromChip a={a} /></dd>
              </div>
              {a.last && a.last !== a.first && (
                <div><dt className="inline">Came back to book through: </dt><dd className="inline font-medium text-text-primary">{a.last}</dd></div>
              )}
              {a.campaign && <div><dt className="inline">Campaign: </dt><dd className="inline font-medium text-text-primary">{a.campaign}</dd></div>}
              {a.landing && <div><dt className="inline">First page: </dt><dd className="inline">{a.landing}</dd></div>}
              {a.leadSource?.source && (
                <div><dt className="inline">As a lead: </dt><dd className="inline">{a.leadSource.source}{a.leadSource.detail ? ` · ${a.leadSource.detail}` : ''}</dd></div>
              )}
            </dl>
          )}
      {!loading && a?.label ? (
        <div className="mt-1 text-caption-1-regular text-text-tertiary">{FROM[a.from] || ''}{a.device ? ` · ${a.device}` : ''}</div>
      ) : null}
    </div>
  );
}

/** Loads where a client came from (users.id or clients.id) and shows the box. */
export function ClientCameFrom({ clientId }) {
  const [a, setA] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!clientId) return undefined;
    let off = false;
    setLoading(true);
    staffFetch(`/leads/client-source/${encodeURIComponent(clientId)}`)
      .then((d) => { if (!off) setA(d.attribution); })
      .catch(() => { if (!off) setA(null); })
      .finally(() => { if (!off) setLoading(false); });
    return () => { off = true; };
  }, [clientId]);
  if (!clientId) return null;
  return <CameFromBox a={a} loading={loading} />;
}
