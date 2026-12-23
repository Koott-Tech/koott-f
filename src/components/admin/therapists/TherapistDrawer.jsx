'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  RiCalendarCloseLine,
  RiCalendarEventLine,
  RiDeleteBinLine,
  RiEditLine,
  RiErrorWarningLine,
  RiFileCopyLine,
  RiMailLine,
  RiMoneyRupeeCircleLine,
  RiPhoneLine,
  RiTimeLine,
  RiUserAddLine,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Select, SelectItem } from '@/components/board/base/select/select';
import { SkeletonText } from '@/components/board/base/skeleton/skeleton';
import { Tab, TabList, TabPanel, Tabs } from '@/components/board/base/tabs/tabs';
import { toast } from '@/components/board/base/toast/toast';
import { DetailDrawer, HistorySection } from '@/components/admin/kit';
import { DateField, ErrorText, Hint, SelectField } from '@/components/admin/bookings/forms/fields';
import { adminApi } from '@/lib/api/staff';
import { cx } from '@/lib/board/cx';
import { WEEKDAYS, describeBlock, prettyDate } from './blocking';
import { inr as priceInr } from './pricing';
import { clearTherapistCaches, loadBlocks, loadPricing, loadWorkingHours, useLoader } from './therapistsData';
import { formatDay, inr, initialsOf, istToday, therapistName } from './therapistFormat';
import { DAYS, describeDay } from './workingHours';

/** A round photo (or initials). Sized inline: the site's img { height: auto } beats size utilities. */
export function TherapistPhoto({ row, size = 40 }) {
  const style = { width: size, height: size };
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-avatar-neutral-background text-caption-1-semibold text-text-secondary"
      style={style}
      aria-hidden
    >
      {row?.photo ? (
        <img src={row.photo} alt="" loading="lazy" decoding="async" style={{ ...style, objectFit: 'cover', maxWidth: 'none' }} />
      ) : (
        initialsOf(row?.name)
      )}
    </span>
  );
}

/** Chips for a row: status, calendar, group, duplicate. */
export function therapistChips(row, groupById) {
  if (!row) return [];
  const group = row.groupId ? groupById?.get(String(row.groupId)) : null;
  return [
    row.active === false ? { id: 'inactive', label: 'Inactive', color: 'gray' } : row.active ? { id: 'active', label: 'Active', color: 'lime' } : null,
    row.linked ? null : { id: 'unlinked', label: 'Not linked to a profile', color: 'orange' },
    row.calendar ? { id: 'cal', label: 'Calendar synced', color: 'blue' } : { id: 'cal', label: 'Calendar not synced', color: 'neutral' },
    group ? { id: 'group', label: group.name, color: 'soft' } : null,
    row.duplicate ? { id: 'dup', label: 'Possible duplicate', color: 'yellow' } : null,
  ].filter(Boolean);
}

function Rows({ rows }) {
  const list = rows.filter((r) => r && r[1] != null && r[1] !== '');
  if (!list.length) return null;
  return (
    <dl className="grid grid-cols-[9rem_1fr] gap-x-3 gap-y-2">
      {list.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-text-secondary">{label}</dt>
          <dd className="min-w-0 break-words text-text-primary">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PanelState({ loaded, label }) {
  if (loaded.error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <ErrorText>{loaded.error.message || `Couldn’t load ${label}.`}</ErrorText>
        <Button variant="secondary" size="small" onClick={loaded.reload}>
          Retry
        </Button>
      </div>
    );
  }
  return (
    <div role="status" aria-label="Loading">
      <SkeletonText lines={4} />
    </div>
  );
}

/** Reload a tab's data when the page says it changed (after a save). */
function useRefresh(loaded, refresh) {
  const { reload } = loaded;
  const seen = useRef(refresh);
  useEffect(() => {
    if (refresh !== seen.current) {
      seen.current = refresh;
      reload();
    }
  }, [refresh, reload]);
}

/* ----------------------------------------------------------------- tabs */

function OverviewTab({ row, groups, groupsReady, onGroupChange, range }) {
  const p = row.summary?.psychologist || {};
  const [saving, setSaving] = useState(false);
  // The Bookings page is an admin page (HR reaches this one at /hr/therapists).
  const inAdmin = String(usePathname() || '').startsWith('/admin');
  return (
    <div className="flex flex-col gap-6">
      {row.duplicate ? (
        <div className="flex items-start gap-2 rounded-xl bg-status-yellow-background px-3 py-2 text-status-yellow-text">
          <RiErrorWarningLine className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Another row has the same name but a different (or no) profile. Bookings could be splitting across them. Ask a developer to merge
            them, or book with the exact spelling of the right one.
          </span>
        </div>
      ) : null}
      <div className="flex items-center gap-3">
        <TherapistPhoto row={row} size={64} />
        <div className="flex min-w-0 flex-col gap-1">
          {row.email ? (
            <a href={`mailto:${row.email}`} className="inline-flex items-center gap-1.5 break-all text-text-primary underline-offset-2 hover:underline">
              <RiMailLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
              {row.email}
            </a>
          ) : null}
          {row.phone ? (
            <a href={`tel:${row.phone}`} className="inline-flex items-center gap-1.5 text-text-primary underline-offset-2 hover:underline">
              <RiPhoneLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
              {row.phone}
            </a>
          ) : null}
        </div>
      </div>

      <section aria-label="Bookings" className="flex flex-col gap-3">
        <h3 className="text-caption-1-medium text-text-secondary uppercase">
          Bookings {range?.from && range?.to ? `· ${prettyDate(range.from)} – ${prettyDate(range.to)}` : ''}
        </h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ['Bookings', row.bookingsCount],
            ['Completed', row.completedCount],
            ['Revenue', inr(row.revenue)],
            ['Last booking', formatDay(row.latestBookingAt) || '—'],
          ].map(([label, value]) => (
            <div key={label} className="flex flex-col gap-1 rounded-xl border border-border-button-default p-3">
              <span className="text-caption-1-regular text-text-secondary">{label}</span>
              <span className="text-headline-semibold tabular-nums text-text-primary">{value}</span>
            </div>
          ))}
        </div>
        {row.linked && inAdmin ? (
          <Link
            href={`/admin/bookings?psychologist_id=${encodeURIComponent(row.id)}&status=all`}
            className="self-start text-body-medium text-text-primary underline underline-offset-2"
          >
            See their bookings
          </Link>
        ) : null}
      </section>

      {row.linked ? (
        <section aria-label="Group" className="flex flex-col gap-2">
          <h3 className="text-caption-1-medium text-text-secondary uppercase">Group</h3>
          {groupsReady ? (
            <SelectField
              label="Therapist group"
              value={row.groupId ? String(row.groupId) : 'none'}
              isDisabled={saving}
              onChange={async (value) => {
                if (!value || value === (row.groupId ? String(row.groupId) : 'none')) return;
                setSaving(true);
                try {
                  await onGroupChange(row, value === 'none' ? null : value);
                } finally {
                  setSaving(false);
                }
              }}
              options={[{ value: 'none', label: 'No group' }, ...groups.map((g) => ({ value: String(g.id), label: g.name }))]}
              hint="Internal only: the group report and the booking-page order. Clients never see it."
            />
          ) : (
            <Hint>Groups are managed by admins and HR on the Groups page.</Hint>
          )}
        </section>
      ) : null}

      <section aria-label="Profile" className="flex flex-col gap-3">
        <h3 className="text-caption-1-medium text-text-secondary uppercase">Profile</h3>
        <Rows
          rows={[
            ['Designation', row.designation],
            ['Experience', p.experience_years ? `${p.experience_years} years` : null],
            ['Area of expertise', Array.isArray(p.area_of_expertise) ? p.area_of_expertise.join(', ') : p.area_of_expertise],
            ['Card intro', p.card_intro],
            ['About', p.description],
            ['On Koott since', formatDay(p.createdAt)],
          ]}
        />
        {!row.linked ? <Hint>This row isn’t linked to a therapist profile yet. Link it to edit hours and blocked time.</Hint> : null}
      </section>
    </div>
  );
}

function HoursTab({ row, onEdit, refresh }) {
  const loaded = useLoader(loadWorkingHours, row.id);
  useRefresh(loaded, refresh);
  if (!loaded.data) return <PanelState loaded={loaded} label="working hours" />;
  const { days, isCustom } = loaded.data;
  return (
    <div className="flex flex-col gap-3">
      <Hint>
        India time (IST). {isCustom ? 'Custom hours are set.' : 'Using the platform default (8 AM–10 PM).'} Slots are cut from these hours.
      </Hint>
      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2">
        {DAYS.map(([k, name]) => (
          <div key={k} className="contents">
            <dt className="text-text-secondary">{name}</dt>
            <dd className={cx((days[k] || []).length ? 'text-text-primary' : 'text-text-tertiary')}>{describeDay(days[k])}</dd>
          </div>
        ))}
      </dl>
      <Button variant="secondary" size="small" leadingIcon={RiTimeLine} className="self-start" onClick={onEdit}>
        Edit hours
      </Button>
    </div>
  );
}

function BlocksTab({ row, onBlock, refresh }) {
  const loaded = useLoader(loadBlocks, row.id);
  useRefresh(loaded, refresh);
  const [removing, setRemoving] = useState(null);
  if (!loaded.data) return <PanelState loaded={loaded} label="blocked time" />;
  const { dates, weekly } = loaded.data;

  const remove = async (kind, block) => {
    setRemoving(block.id);
    try {
      const res = kind === 'date' ? await adminApi.deleteDateBlock(row.id, block.id) : await adminApi.deleteRecurringBlock(row.id, block.id);
      if (res && res.success === false) throw new Error(res.message || 'Could not remove that block');
      toast.success(kind === 'date' ? `${prettyDate(block.date)} is available again.` : `${WEEKDAYS[block.day_of_week]}s are available again.`);
      clearTherapistCaches('blocks', row.id);
      loaded.reload();
    } catch (err) {
      toast.error(err?.message || 'Could not remove that block');
    } finally {
      setRemoving(null);
    }
  };

  const list = (title, empty, items, kind) => (
    <section aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-caption-1-medium text-text-secondary uppercase">{title}</h3>
      {items.length === 0 ? (
        <Hint>{empty}</Hint>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-border-button-default px-3 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-body-medium text-text-primary">{b.heading}</span>
                <span className="truncate text-caption-1-regular text-text-secondary">{b.detail}</span>
              </span>
              <Button
                variant="secondary"
                size="xs"
                leadingIcon={RiDeleteBinLine}
                disabled={removing === b.id}
                aria-label={`Unblock ${b.heading}`}
                onClick={() => remove(kind, b)}
              >
                {removing === b.id ? 'Unblocking…' : 'Unblock'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-5">
      <Hint>Blocked hours leave their booking page and are marked in their Google Calendar when it is connected.</Hint>
      <Button variant="secondary" size="small" leadingIcon={RiCalendarCloseLine} className="self-start" onClick={onBlock}>
        Block time
      </Button>
      {list(
        'Blocked dates',
        'No dates blocked.',
        dates.map((b) => ({ ...b, heading: prettyDate(b.date), detail: describeBlock(b) })),
        'date',
      )}
      {list(
        'Blocked every week',
        'No weekly blocks.',
        weekly.map((b) => ({
          ...b,
          heading: `Every ${WEEKDAYS[b.day_of_week]}`,
          detail: b.blocked_until ? `${describeBlock(b)} · until ${prettyDate(b.blocked_until)}` : describeBlock(b),
        })),
        'weekly',
      )}
    </div>
  );
}

// Free starts for one day (GET /admin/psychologists/:id/availability), cached
// 30 s per therapist, day and length like the Bookings forms' FreeTimes.
const freeCache = new Map();
function loadFree(key) {
  const hit = freeCache.get(key);
  if (hit && Date.now() - hit.at < 30_000) return hit.promise;
  const [id, date, kind] = key.split('|');
  const promise = adminApi.getFreeTimes(id, date, { type: kind }).then((res) => {
    if (res && res.success === false) throw new Error(res.message || 'Couldn’t load the free times.');
    const day = (res?.data?.availability || []).find((d) => d.date === date);
    return day?.available_slots || [];
  });
  freeCache.set(key, { at: Date.now(), promise });
  promise.catch(() => freeCache.get(key)?.promise === promise && freeCache.delete(key));
  return promise;
}

function FreeTimesTab({ row }) {
  const kinds =
    row.role === 'psychiatrist'
      ? [
          { value: 'psychiatry_15', label: '15-min consultation' },
          { value: 'psychiatry_30', label: '30-min consultation' },
        ]
      : [
          { value: 'individual', label: 'Individual (50 min)' },
          { value: 'couple', label: 'Couple (1 h 20 min)' },
        ];
  const [date, setDate] = useState(istToday());
  const [kind, setKind] = useState(kinds[0].value);
  const key = date ? `${row.id}|${date}|${kind}` : null;
  const loaded = useLoader(loadFree, key);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <DateField label="Day" value={date} min={istToday()} onChange={setDate} />
        <SelectField label="Session" value={kind} onChange={(k) => k && setKind(k)} options={kinds} />
      </div>
      <section aria-label="Free start times" className="flex flex-col gap-2">
        <h3 className="text-caption-1-medium text-text-secondary uppercase">Free start times (IST)</h3>
        {!key ? (
          <Hint>Pick a day.</Hint>
        ) : loaded.data ? (
          loaded.data.length ? (
            <ul className="flex flex-wrap gap-1.5">
              {loaded.data.map((t) => (
                <li
                  key={t}
                  className="rounded-lg border border-border-button-default bg-background-primary-default px-2.5 py-1 text-caption-1-medium text-text-primary"
                >
                  {t}
                </li>
              ))}
            </ul>
          ) : (
            <Hint>No free times that day in their hours.</Hint>
          )
        ) : (
          <PanelState loaded={loaded} label="the free times" />
        )}
        <Hint>Working hours cut by the session length, a 10-min break after each, minus every booking and hold.</Hint>
      </section>
    </div>
  );
}

function PricingTab({ row, onEdit, refresh }) {
  const loaded = useLoader(loadPricing, row.id);
  useRefresh(loaded, refresh);
  if (!loaded.data) return <PanelState loaded={loaded} label="pricing" />;
  const { meta } = loaded.data;
  const bundles = meta?.configured ? meta.bundles || [] : [];
  return (
    <div className="flex flex-col gap-4">
      <Rows
        rows={[
          ['15-min consultation', meta?.price15 ? priceInr(meta.price15) : 'Not set'],
          ['30-min consultation', meta?.price30 ? priceInr(meta.price30) : 'Not set'],
          ['Packages', bundles.length ? bundles.map((b) => `${b.sessions} × 15 min for ${priceInr(b.price)}`).join(' · ') : 'None'],
        ]}
      />
      {meta && !meta.isPsychiatrist ? <Hint>The designation isn’t Psychiatrist, so pricing can’t be saved yet.</Hint> : null}
      <Button variant="secondary" size="small" leadingIcon={RiMoneyRupeeCircleLine} className="self-start" onClick={onEdit}>
        Edit pricing
      </Button>
    </div>
  );
}

/* --------------------------------------------------------------- drawer */

/**
 * TherapistDrawer: one therapist (admin redesign S3.5), `?therapist=<id>`.
 * Tabs: Overview (contact, bookings in the page's range, group, profile),
 * Hours, Blocked time, Free times, Pricing (psychiatrists) and History.
 * Each tab loads its own data when first shown (cached 30 s), so opening
 * the drawer costs no request. Edits open form drawers over it, through
 * the on* props; `refresh` = { hours, blocks, pricing } counters reload a
 * tab after its form saved.
 */
export default function TherapistDrawer({
  row,
  isOpen,
  onClose,
  isLoading,
  error,
  onRetry,
  groups = [],
  groupsReady = false,
  onGroupChange,
  onEdit,
  onHours,
  onBlock,
  onPricing,
  moreActions = [],
  refresh = {},
  range,
}) {
  const [tab, setTab] = useState('overview');
  const [seenId, setSeenId] = useState(row?.id ?? null);
  if ((row?.id ?? null) !== seenId) {
    setSeenId(row?.id ?? null);
    setTab('overview');
  }
  const groupById = useMemo(() => new Map(groups.map((g) => [String(g.id), g])), [groups]);
  const linked = Boolean(row?.linked);
  const psychiatrist = row?.role === 'psychiatrist';
  const tabs = [
    { id: 'overview', label: 'Overview' },
    linked && { id: 'hours', label: 'Hours' },
    linked && { id: 'blocks', label: 'Blocked time' },
    linked && { id: 'free', label: 'Free times' },
    linked && psychiatrist && { id: 'pricing', label: 'Pricing' },
    linked && { id: 'history', label: 'History' },
  ].filter(Boolean);
  const selected = tabs.some((t) => t.id === tab) ? tab : 'overview';

  return (
    <DetailDrawer
      isOpen={isOpen}
      onClose={onClose}
      aria-label="Therapist"
      title={row ? therapistName(row) : undefined}
      subtitle={row ? [row.designation, row.email].filter(Boolean).join(' · ') : undefined}
      chips={therapistChips(row, groupById)}
      isLoading={isLoading}
      error={error}
      onRetry={onRetry}
      primaryAction={
        row ? { label: linked ? 'Edit profile' : 'Link profile', icon: linked ? RiEditLine : RiUserAddLine, onPress: () => onEdit?.(row) } : null
      }
      secondaryActions={
        linked
          ? [
              { id: 'hours', label: 'Working hours', icon: RiTimeLine, onPress: () => onHours?.(row) },
              { id: 'block', label: 'Block time', icon: RiCalendarEventLine, onPress: () => onBlock?.(row) },
            ]
          : []
      }
      menuActions={[
        linked && psychiatrist ? { id: 'pricing', label: 'Psychiatry pricing', icon: RiMoneyRupeeCircleLine, onPress: () => onPricing?.(row) } : null,
        ...moreActions,
        row?.email
          ? {
              id: 'copy',
              label: 'Copy email',
              icon: RiFileCopyLine,
              onPress: async () => {
                try {
                  await navigator.clipboard?.writeText(row.email);
                  toast.success('Email copied.');
                } catch {
                  toast.error('Couldn’t copy the email.');
                }
              },
            }
          : null,
      ]}
    >
      {row ? (
        <Tabs selectedKey={selected} onSelectionChange={(k) => setTab(String(k))}>
          <TabList aria-label="Therapist details" className="overflow-x-auto">
            {tabs.map((t) => (
              <Tab key={t.id} id={t.id}>
                {t.label}
              </Tab>
            ))}
          </TabList>
          <TabPanel id="overview">
            <OverviewTab row={row} groups={groups} groupsReady={groupsReady} onGroupChange={onGroupChange} range={range} />
          </TabPanel>
          {linked ? (
            <>
              <TabPanel id="hours">
                <HoursTab row={row} onEdit={() => onHours?.(row)} refresh={refresh.hours} />
              </TabPanel>
              <TabPanel id="blocks">
                <BlocksTab row={row} onBlock={() => onBlock?.(row)} refresh={refresh.blocks} />
              </TabPanel>
              <TabPanel id="free">
                <FreeTimesTab row={row} />
              </TabPanel>
              {psychiatrist ? (
                <TabPanel id="pricing">
                  <PricingTab row={row} onEdit={() => onPricing?.(row)} refresh={refresh.pricing} />
                </TabPanel>
              ) : null}
              <TabPanel id="history">
                <HistorySection recordId={row.id} />
              </TabPanel>
            </>
          ) : null}
        </Tabs>
      ) : null}
    </DetailDrawer>
  );
}
