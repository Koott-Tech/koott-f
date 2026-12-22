'use client';

/**
 * A client's bookings (Finance → Users → Bookings history): packages with
 * their sessions, then individual sessions and assessments, each with a menu
 * to see its details or copy its IDs. In a BoardUI drawer since story 16.2
 * (it was components/ClientBookingsHistoryModal.jsx); same call, grouping,
 * dates and words.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  RiArrowRightSLine, RiCalendarLine, RiCheckLine, RiFileCopyLine, RiEyeLine, RiMore2Fill, RiBox3Line, RiUserLine,
} from '@remixicon/react';
import LoadError from '@/components/finance/LoadError';
import DetailDrawer from '@/components/admin/kit/DetailDrawer';
import { PageSpinner } from '@/components/admin/kit/pageUi';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/admin/kit/RowMenu';
import { Button } from '@/components/board/base/buttons/button';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/board/base/modal/modal';
import { sessionsApi } from '@/lib/api/staff';
import { sessionBookedAtIso } from '@/lib/sessionBookedAt';

function scheduledSlotMs(s) {
  const d = s?.scheduled_date;
  if (!d) return 0;
  const dateOnly = String(d).slice(0, 10);
  const rawT = s.scheduled_time != null ? String(s.scheduled_time) : '00:00:00';
  const t = rawT.split('.')[0].trim();
  const parts = t.split(':');
  const hh = String(parts[0] || '00').padStart(2, '0');
  const mm = String(parts[1] || '00').padStart(2, '0');
  const ss = String((parts[2] || '00').split('.')[0]).padStart(2, '0');
  const ms = new Date(`${dateOnly}T${hh}:${mm}:${ss}`).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function formatDateLabel(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function formatTimeLabel(t) {
  if (t == null || t === '') return '';
  const raw = String(t).split('.')[0].trim();
  const [h, m] = raw.split(':');
  if (h == null || m == null) return raw;
  const hr = parseInt(h, 10);
  const min = parseInt(m, 10);
  if (Number.isNaN(hr) || Number.isNaN(min)) return raw;
  const period = hr >= 12 ? 'PM' : 'AM';
  const h12 = hr % 12 || 12;
  return `${h12}:${String(min).padStart(2, '0')} ${period}`;
}

function statusLabel(status) {
  if (!status) return '—';
  const s = String(status).toLowerCase();
  const map = {
    booked: 'Booked',
    scheduled: 'Scheduled',
    rescheduled: 'Rescheduled',
    reschedule_requested: 'Reschedule requested',
    completed: 'Completed',
    cancelled: 'Cancelled',
    no_show: 'No show',
    noshow: 'No show',
    confirmed: 'Confirmed',
  };
  return map[s] || status;
}

function formatPriceLabel(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return `Rs ${n.toLocaleString('en-IN')}`;
}

function packageProgressLine(pkg, sessionsInGroup) {
  const total =
    pkg?.session_count ?? pkg?.total_sessions ?? (sessionsInGroup?.length || 0);
  const completed = (sessionsInGroup || []).filter((x) => x.status === 'completed').length;
  const upcoming = (sessionsInGroup || []).filter((x) =>
    ['booked', 'scheduled', 'rescheduled', 'reschedule_requested', 'confirmed'].includes(
      String(x.status || '').toLowerCase()
    )
  ).length;
  if (total > 0 && completed >= total) {
    return `Complete · ${completed}/${total}`;
  }
  if (total > 0) {
    return `${completed}/${total} done${upcoming ? ` · ${upcoming} upcoming` : ''}`;
  }
  return `${completed} session(s)`;
}

function copyText(text, setDone) {
  if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
  navigator.clipboard.writeText(text).then(() => {
    setDone?.(true);
    setTimeout(() => setDone?.(false), 1600);
  });
}

/** @param {{ entries: { label: string; value: string | null | undefined }[]; onViewDetails?: () => void }} props */
function IdMenu({ entries, onViewDetails }) {
  const [copied, setCopied] = useState(false);
  const clean = entries.filter((e) => e.value != null && String(e.value).length > 0);
  const showMenu = clean.length > 0 || onViewDetails;
  if (!showMenu) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="xs" iconOnly leadingIcon={copied ? RiCheckLine : RiMore2Fill} aria-label="Session actions" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Session actions" className="w-[min(100vw-2rem,22rem)]">
        {onViewDetails && (
          <>
            <DropdownMenuItem onSelect={() => onViewDetails()}>
              <RiEyeLine className="size-3.5 shrink-0 text-foreground-icon-secondary" aria-hidden />
              <span>View details</span>
            </DropdownMenuItem>
            {clean.length > 0 && <DropdownMenuSeparator />}
          </>
        )}
        {clean.length > 0 && (
          <DropdownMenuGroup>
            <DropdownMenuLabel>Copy ID</DropdownMenuLabel>
            {clean.map((e) => (
              <DropdownMenuItem key={e.label} className="flex-col items-start gap-0.5" onSelect={() => copyText(String(e.value), setCopied)}>
                <span className="text-caption-2-regular text-text-secondary">{e.label}</span>
                <span className="break-all font-mono text-caption-1-regular text-text-primary">{e.value}</span>
                <span className="flex items-center gap-1 text-caption-2-regular text-accent-700">
                  <RiFileCopyLine className="size-3" aria-hidden /> Tap to copy
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function DetailRow({ label, value }) {
  if (value == null || value === '') return null;
  const str = String(value);
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2 border-b border-separator-border py-2 text-caption-1-regular last:border-0">
      <span className="shrink-0 text-text-secondary">{label}</span>
      <span className="text-text-primary">{str}</span>
    </div>
  );
}

/**
 * @param {{ open: boolean; onClose: () => void; payload: { session: object; packageId?: string | null; kind?: string } | null }} props
 */
function SessionDetailOverlay({ open, onClose, payload }) {
  const [copiedLine, setCopiedLine] = useState(null);

  if (!open || !payload?.session) return null;

  const s = payload.session;
  const packageId = payload.packageId ?? s.package_id ?? null;
  const psych = s.psychologist;
  const psychName = psych
    ? `${psych.first_name || ''} ${psych.last_name || ''}`.trim()
    : null;
  const isAssessment =
    s._kind === 'assessment' ||
    s.session_type === 'assessment' ||
    s.type === 'assessment' ||
    s.assessment_id;

  const title = isAssessment
    ? `Assessment${s.assessment_title ? ` · ${s.assessment_title}` : ''}`
    : packageId
      ? 'Package session'
      : 'Individual therapy';

  const copyOne = (key, text) => {
    if (text == null || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(String(text)).then(() => {
      setCopiedLine(key);
      setTimeout(() => setCopiedLine(null), 1600);
    });
  };

  const idRows = [
    { key: 'session', label: 'Session ID', value: s.id },
    { key: 'package', label: 'Package ID', value: packageId },
    { key: 'payment', label: 'Payment ID', value: s.payment_id },
    { key: 'assessment', label: 'Assessment ID', value: s.assessment_id },
  ].filter((r) => r.value != null && String(r.value).length > 0);

  return (
    <Modal isOpen onOpenChange={(o) => { if (!o) onClose(); }} size="sm">
      <ModalHeader title={title} closeLabel="Close details" />
      <ModalBody>
        <p className="mb-2 text-caption-2-medium uppercase text-text-tertiary">Summary</p>
        <div className="mb-4 rounded-xl border border-separator-border bg-background-full px-3 py-1">
          <DetailRow label="Status" value={statusLabel(s.status)} />
          <DetailRow label="Booked" value={formatDateLabel(sessionBookedAtIso(s))} />
          <DetailRow
            label="Scheduled"
            value={`${formatDateLabel(s.scheduled_date)}${s.scheduled_time ? ` · ${formatTimeLabel(s.scheduled_time)}` : ''}`}
          />
          <DetailRow label="Therapist" value={psychName || (isAssessment ? 'Unassigned' : '—')} />
          {s.session_type && <DetailRow label="Session type" value={s.session_type} />}
          {s.price != null && s.price !== '' && <DetailRow label="Price" value={String(s.price)} />}
        </div>

        <p className="mb-2 text-caption-2-medium uppercase text-text-tertiary">Identifiers</p>
        <div className="rounded-xl border border-separator-border bg-background-full px-2">
          {idRows.map((r) => (
            <div key={r.key} className="flex items-start justify-between gap-2 border-b border-separator-border py-2 last:border-0">
              <div className="min-w-0 flex-1">
                <div className="text-caption-2-regular text-text-secondary">{r.label}</div>
                <div className="mt-0.5 break-all font-mono text-caption-2-regular text-text-primary">{r.value}</div>
              </div>
              <Button
                variant="ghost"
                size="xs"
                iconOnly
                leadingIcon={copiedLine === r.key ? RiCheckLine : RiFileCopyLine}
                onClick={() => copyOne(r.key, String(r.value))}
                title="Copy"
                aria-label="Copy"
              />
            </div>
          ))}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" className="w-full" onClick={onClose}>Close</Button>
      </ModalFooter>
    </Modal>
  );
}

/** The lines every booking card shows: booked, scheduled, price and therapist. */
function BookingLines({ s, therapist }) {
  return (
    <div className="mt-1 flex flex-col gap-0.5 text-text-secondary">
      <div>
        <span className="text-text-tertiary">Booked</span> {formatDateLabel(sessionBookedAtIso(s))}
      </div>
      <div>
        <span className="text-text-tertiary">Scheduled</span> {formatDateLabel(s.scheduled_date)}
        {s.scheduled_time ? ` · ${formatTimeLabel(s.scheduled_time)}` : ''}
      </div>
      {s.price != null && s.price !== '' && (
        <div>
          <span className="text-text-tertiary">Price</span> {formatPriceLabel(s.price)}
        </div>
      )}
      <div className="flex items-center gap-1">
        <RiUserLine className="size-3 shrink-0 text-foreground-icon-tertiary" aria-hidden />
        <span>{therapist}</span>
      </div>
    </div>
  );
}

function SessionBlock({ s, packageId, onViewDetails }) {
  const name = s.psychologist
    ? `${s.psychologist.first_name || ''} ${s.psychologist.last_name || ''}`.trim()
    : null;

  const idEntries = [
    { label: 'Session', value: s.id },
    { label: 'Package', value: packageId || null },
  ];

  return (
    <div className="rounded-lg border border-separator-border bg-background-full px-3 py-2.5 text-caption-1-regular">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-caption-1-medium text-text-primary">{statusLabel(s.status)}</div>
          <BookingLines s={s} therapist={name || '—'} />
        </div>
        <IdMenu entries={idEntries} onViewDetails={onViewDetails} />
      </div>
    </div>
  );
}

export default function ClientBookingsHistory({ isOpen, onClose, clientId, displayName }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [sessions, setSessions] = useState([]);
  const [sessionDetailPayload, setSessionDetailPayload] = useState(null);

  useEffect(() => {
    if (!isOpen) setSessionDetailPayload(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !clientId) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      setSessions([]);
      try {
        const response = await sessionsApi.getAllSessions({
          client_id: clientId,
          page: 1,
          limit: 500,
          sort: 'scheduled_date',
          order: 'desc',
        });
        if (cancelled) return;
        if (!response?.success) {
          setError(response?.message || 'Failed to load bookings');
          setSessions([]);
          return;
        }
        const list = response?.data?.sessions || [];
        setSessions(Array.isArray(list) ? list : []);
      } catch (e) {
        if (!cancelled) {
          setError(e?.message || 'Failed to load bookings');
          setSessions([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, clientId, attempt]);

  const { packageGroups, individuals } = useMemo(() => {
    const byPackage = new Map();
    const indiv = [];
    for (const s of sessions) {
      const isAssessment =
        s.session_type === 'assessment' || s.type === 'assessment' || s.assessment_id;
      if (isAssessment) {
        indiv.push({ ...s, _kind: 'assessment' });
        continue;
      }
      if (s.package_id) {
        const pid = s.package_id;
        if (!byPackage.has(pid)) {
          byPackage.set(pid, {
            package: s.package || {
              id: pid,
              name: 'Therapy package',
              session_count: null,
            },
            package_id: pid,
            sessions: [],
          });
        }
        byPackage.get(pid).sessions.push(s);
      } else {
        indiv.push({ ...s, _kind: 'therapy' });
      }
    }
    for (const g of byPackage.values()) {
      g.sessions.sort((a, b) => scheduledSlotMs(a) - scheduledSlotMs(b));
    }
    const packageGroups = Array.from(byPackage.values()).sort((a, b) => {
      const am = Math.max(0, ...a.sessions.map(scheduledSlotMs));
      const bm = Math.max(0, ...b.sessions.map(scheduledSlotMs));
      return bm - am;
    });
    indiv.sort((a, b) => scheduledSlotMs(b) - scheduledSlotMs(a));
    return {
      packageGroups,
      individuals: indiv,
    };
  }, [sessions]);

  return (
    <>
      <DetailDrawer
        isOpen={isOpen}
        onClose={onClose}
        title="Bookings history"
        subtitle={displayName || undefined}
        size="lg"
      >
        <div className="flex flex-col gap-6">
          {!clientId && (
            <p className="rounded-md bg-status-yellow-background px-2.5 py-2 text-caption-1-regular text-status-yellow-text">
              No client profile is linked to this account. History cannot be loaded.
            </p>
          )}

          {clientId && loading && <PageSpinner label="Loading…" className="py-14" />}

          {clientId && !loading && error && <LoadError message={error} onRetry={() => setAttempt((n) => n + 1)} />}

          {clientId && !loading && !error && sessions.length === 0 && (
            <p className="py-10 text-center text-caption-1-regular text-text-secondary">No bookings for this client.</p>
          )}

          {clientId && !loading && !error && sessions.length > 0 && (
            <>
              {packageGroups.length > 0 && (
                <section>
                  <h3 className="mb-3.5 text-caption-1-semibold uppercase text-text-secondary">Packages</h3>
                  <div className="flex flex-col gap-3">
                    {packageGroups.map((group) => {
                      const pkg = group.package;
                      const pid = group.package_id;
                      const title = pkg?.name || pkg?.description || 'Therapy package';
                      const packageIdEntries = [{ label: 'Package (catalog) ID', value: pid }];

                      return (
                        <details key={pid} className="group rounded-lg border border-separator-border bg-background-secondary-default open:bg-background-full">
                          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring [&::-webkit-details-marker]:hidden">
                            <RiArrowRightSLine className="size-3.5 shrink-0 text-foreground-icon-tertiary transition-transform duration-200 group-open:rotate-90" aria-hidden />
                            <RiBox3Line className="size-3.5 shrink-0 text-accent-700" aria-hidden />
                            <div className="min-w-0 flex-1">
                              <div className="text-caption-1-medium text-text-primary">{title}</div>
                              <div className="mt-0.5 text-caption-2-regular text-text-secondary">
                                {packageProgressLine(pkg, group.sessions)} · {group.sessions.length} session
                                {group.sessions.length !== 1 ? 's' : ''}
                              </div>
                            </div>
                            <span
                              onClick={(e) => e.stopPropagation()}
                              onKeyDown={(e) => e.stopPropagation()}
                              className="inline-flex shrink-0"
                              role="presentation"
                            >
                              <IdMenu entries={packageIdEntries} />
                            </span>
                          </summary>
                          <div className="flex flex-col gap-3 border-t border-separator-border px-4 pb-4 pt-3">
                            {group.sessions.map((s) => (
                              <SessionBlock
                                key={s.id}
                                s={s}
                                packageId={pid}
                                onViewDetails={() =>
                                  setSessionDetailPayload({
                                    session: s,
                                    packageId: pid,
                                  })
                                }
                              />
                            ))}
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </section>
              )}

              {individuals.length > 0 && (
                <section>
                  <h3 className="mb-3.5 text-caption-1-semibold uppercase text-text-secondary">Individual &amp; assessments</h3>
                  <div className="flex flex-col gap-3">
                    {individuals.map((s) => {
                      const isAssess = s._kind === 'assessment';
                      const idEntries = [
                        { label: 'Session', value: s.id },
                        ...(s.assessment_id
                          ? [{ label: 'Assessment', value: s.assessment_id }]
                          : []),
                      ];

                      return (
                        <div key={s.id} className="rounded-lg border border-separator-border bg-background-full px-4 py-3 text-caption-1-regular">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 text-caption-1-medium text-text-primary">
                                <RiCalendarLine className={`size-3.5 shrink-0 ${isAssess ? 'text-status-cyan-text' : 'text-foreground-icon-secondary'}`} aria-hidden />
                                <span>
                                  {isAssess
                                    ? `Assessment${s.assessment_title ? ` · ${s.assessment_title}` : ''}`
                                    : 'Individual therapy'}
                                </span>
                                <span className="text-caption-1-regular text-text-tertiary">· {statusLabel(s.status)}</span>
                              </div>
                              <BookingLines
                                s={s}
                                therapist={s.psychologist
                                  ? `${s.psychologist.first_name || ''} ${s.psychologist.last_name || ''}`.trim()
                                  : isAssess
                                    ? 'Unassigned'
                                    : '—'}
                              />
                            </div>
                            <IdMenu
                              entries={idEntries}
                              onViewDetails={() =>
                                setSessionDetailPayload({
                                  session: s,
                                  packageId: s.package_id || null,
                                })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </DetailDrawer>

      {sessionDetailPayload && (
        <SessionDetailOverlay
          open
          onClose={() => setSessionDetailPayload(null)}
          payload={sessionDetailPayload}
        />
      )}
    </>
  );
}
