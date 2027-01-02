'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RiRefreshLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import { AlertDialog } from '@/components/board/base/modal/modal';
import { Skeleton, SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { toast } from '@/components/board/base/toast/toast';
import { EmptyState, formatWhen } from '@/components/admin/kit';
import { CARD, KitPage } from '@/components/admin/kit/pageUi';
import { clearTherapistCaches } from '@/components/admin/therapists/therapistsData';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import ChangeValue from './ChangeValue';
import { labelOf } from './ownProfile';

const NOTE_MAX = 500;
const PER_PAGE = 100;
const nameOf = (change) => change.therapist?.name || 'Therapist';

/** One entry for each therapist, in the order of their newest change. */
const byTherapist = (changes) => [...changes.reduce((all, c) => all.set(c.therapist.id, [...(all.get(c.therapist.id) || []), c]), new Map()).values()];

const Side = ({ title, children }) => (
  <div className="flex min-w-0 flex-col gap-1">
    <p className="text-caption-1-medium text-text-secondary">{title}</p>
    {children}
  </div>
);

/**
 * /admin/profile-changes and /hr/profile-changes: what therapists want changed in their public profile, the
 * old beside the new. Clients see the old one until it is approved (koott-b utils/profileChanges.js).
 */
export default function ProfileChangesPage() {
  const [status, setStatus] = useState('open');
  const [list, setList] = useState(null); // { changes, page, totalPages }
  const [tags, setTags] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refusing, setRefusing] = useState([]); // the changes; they stay while the window closes
  const [isRefusing, setIsRefusing] = useState(false);
  const [note, setNote] = useState('');
  const asked = useRef(0); // an older answer never replaces a newer one

  const load = useCallback(async (page = 1) => {
    const mine = ++asked.current;
    try {
      const { data } = await adminApi.getProfileChanges({ status, page, limit: PER_PAGE });
      if (mine !== asked.current) return;
      setList((old) => ({ changes: page > 1 ? [...old.changes, ...data.changes.filter((c) => !old.changes.some((o) => o.id === c.id))] : data.changes, page, totalPages: data.pagination.totalPages }));
      setError('');
    } catch (err) {
      if (mine === asked.current) setError(err.message);
    }
  }, [status]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the first load, and another list
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    adminApi.getTagOptions().then((res) => setTags(res?.data?.tags || null)).catch(() => {}); // without it, the stored words show
  }, []);

  const decide = async (changes, approve, why = '') => {
    setBusy(true);
    try {
      const res = await adminApi.decideProfileChanges(changes.map((c) => c.id), approve, why);
      toast.success(res.message);
    } catch (err) {
      toast.error(err.message, { duration: Infinity });
    }
    clearTherapistCaches();
    await load();
    setBusy(false);
  };
  const askRefuse = (changes) => {
    setRefusing(changes);
    setNote('');
    setIsRefusing(true);
  };
  const show = (next) => {
    if (next === status) return;
    setList(null);
    setStatus(next);
  };

  return (
    <KitPage
      title="Profile changes"
      description="Until you approve a change, clients see the old profile. Videos and articles go live without approval."
      maxWidth="max-w-[1100px]"
      actions={
        <>
          {[['open', 'Open'], ['decided', 'Decided']].map(([value, label]) => (
            <Button key={value} size="small" variant={status === value ? 'primary' : 'secondary'} aria-pressed={status === value} onClick={() => show(value)}>{label}</Button>
          ))}
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={() => load()}>Refresh</Button>
        </>
      }
    >
      {error ? <div className={CARD}><EmptyState message={error} actionLabel="Try again" onAction={() => load()} /></div> : null}
      {!list && !error ? (
        <div role="status" aria-label="Loading" className={cx(CARD, 'flex flex-col gap-4 p-4')}>
          <Skeleton shape="text" className="h-4 w-40" />
          <SkeletonText lines={4} />
        </div>
      ) : null}
      {list && !error && !list.changes.length ? <div className={CARD}><EmptyState message={status === 'open' ? 'No profile changes to approve.' : 'Nothing was decided yet.'} /></div> : null}
      {list && !error ? byTherapist(list.changes).map((changes) => {
        const fits = changes.filter((c) => c.status === 'open' && !c.outdated);
        const name = nameOf(changes[0]);
        return (
          <section key={changes[0].therapist.id} aria-label={name} className={cx(CARD, 'flex flex-col gap-2 p-4')}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-body-medium text-text-primary">{name}</h2>
              {fits.length > 1 ? <Button size="small" disabled={busy} aria-label={`Approve all of ${name}`} onClick={() => decide(fits, true)}>Approve all {fits.length}</Button> : null}
            </div>
            <ul className="flex flex-col divide-y divide-separator-border">
              {changes.map((c) => (
                <li key={c.id} aria-label={labelOf(c.field)} className="flex flex-col gap-3 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-body-medium text-text-primary">{labelOf(c.field)}</h3>
                    <span className="text-caption-1-regular text-text-secondary">{formatWhen(c.suggested_at)}</span>
                    {c.outdated ? <Chip variant="caption" color="neutral">Outdated</Chip> : null}
                    {c.status === 'open' ? (
                      <span className="ml-auto flex gap-2">
                        <Button variant="secondary" size="small" disabled={busy} aria-label={`Refuse ${labelOf(c.field)} of ${name}`} onClick={() => askRefuse([c])}>Refuse</Button>
                        {c.outdated ? null : <Button variant="secondary" size="small" disabled={busy} aria-label={`Approve ${labelOf(c.field)} of ${name}`} onClick={() => decide([c], true)}>Approve</Button>}
                      </span>
                    ) : (
                      <span className="ml-auto flex flex-wrap items-center gap-2 text-caption-1-regular text-text-secondary">
                        <Chip variant="caption" color={c.status === 'approved' ? 'lime' : 'rose'}>{c.status === 'approved' ? 'Approved' : 'Refused'}</Chip>
                        {[c.decided_by?.name, formatWhen(c.decided_at)].filter(Boolean).join(', ')}
                      </span>
                    )}
                  </div>
                  {c.outdated ? <p className="text-body-regular text-text-secondary">This was changed in Edit profile after the therapist sent it, so it can only be refused.</p> : null}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Side title="Old"><ChangeValue field={c.field} value={c.old_value} tags={tags} label={`Old: ${labelOf(c.field)}`} /></Side>
                    <Side title="New"><ChangeValue field={c.field} value={c.new_value} tags={tags} label={`New: ${labelOf(c.field)}`} /></Side>
                  </div>
                  {c.note ? <p className="break-words text-body-regular text-text-secondary">Reason: {c.note}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        );
      }) : null}
      {list && !error && list.page < list.totalPages ? <Button variant="secondary" size="small" className="self-center" onClick={() => load(list.page + 1)}>Show more</Button> : null}

      <AlertDialog
        isOpen={isRefusing}
        onOpenChange={setIsRefusing}
        title="Refuse this change?"
        description={refusing.length ? `${nameOf(refusing[0])}: ${refusing.map((c) => labelOf(c.field)).join(', ')}. The profile stays as it is.` : undefined}
        confirmLabel="Refuse"
        onConfirm={() => decide(refusing, false, note.trim())}
      >
        <Textarea label="Reason (optional)" hint="The therapist sees it." rows={3} maxLength={NOTE_MAX} value={note} onChange={setNote} />
      </AlertDialog>
    </KitPage>
  );
}
