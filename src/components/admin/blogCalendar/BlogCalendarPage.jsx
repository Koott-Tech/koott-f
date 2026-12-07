'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  RiAddLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCalendarLine,
  RiLayoutColumnLine,
  RiRefreshLine,
  RiStethoscopeLine,
} from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { IconButton } from '@/components/board/base/buttons/icon-button';
import { Chip } from '@/components/board/base/badges/chip';
import { Input } from '@/components/board/base/input/input';
import { Textarea } from '@/components/board/base/textarea/textarea';
import { SegmentedControl, SegmentedControlItem } from '@/components/board/base/segmented-control/segmented-control';
import { toast } from '@/components/board/base/toast/toast';
import { CARD, KitPage, PageSpinner } from '@/components/admin/kit/pageUi';
import { FormDrawer, useCachedLoad, useUrlFilters } from '@/components/admin/kit';
import { DateField, FormSection, Hint } from '@/components/admin/bookings/forms/fields';
import { PeoplePicker } from '@/components/admin/leads/LeadForms';
import { useDashBase } from '@/lib/dashBase';
import { cx } from '@/lib/board/cx';
import {
  BLOG_CALENDAR_CACHE,
  BLOG_CALENDAR_SCHEMA,
  NEW_PLAN,
  STAGES,
  addMonths,
  blogCalendarApi,
  byDay,
  byStage,
  canSendForReview,
  fetchBlogCalendar,
  itemHref,
  itemKey,
  itemLine,
  monthLabel,
  monthOrNow,
  monthWeeks,
  stageOf,
  thisMonth,
  validatePlan,
} from './blogCalendarData';

const WEEKDAYS = [
  ['Sun', 'Sunday'],
  ['Mon', 'Monday'],
  ['Tue', 'Tuesday'],
  ['Wed', 'Wednesday'],
  ['Thu', 'Thursday'],
  ['Fri', 'Friday'],
  ['Sat', 'Saturday'],
];
const LINK = 'rounded-sm text-caption-1-medium text-text-primary underline underline-offset-2 hover:text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring';
const QUIET_LINK = 'rounded-sm text-caption-1-regular text-text-secondary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring';

function Dot({ stage, className }) {
  return <span aria-hidden className={cx('inline-block size-2 shrink-0 rounded-full', stageOf(stage).dot, className)} />;
}

/** One post or plan on the board. */
function ItemCard({ item: i, base, onReview }) {
  return (
    <li className={cx(CARD, 'flex flex-col gap-1 p-3')}>
      <span className="break-words text-body-medium text-text-primary">{i.title || 'Untitled post'}</span>
      <span className="text-caption-1-regular text-text-secondary">{itemLine(i)}</span>
      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
        {i.kind === 'post' ? (
          <Link href={itemHref(base, i)} className={LINK}>
            Edit<span className="sr-only"> {i.title}</span>
          </Link>
        ) : null}
        {canSendForReview(i) ? (
          <button type="button" onClick={() => onReview(i)} className={cx(LINK, 'cursor-pointer')}>
            {i.stage === 'checked' ? 'Check again' : 'Send to a therapist'}
            <span className="sr-only"> ({i.title})</span>
          </button>
        ) : null}
        {i.kind === 'plan' ? (
          <Link href={`${base}/blogs/new`} className={LINK}>
            Write the draft<span className="sr-only"> for {i.title}</span>
          </Link>
        ) : null}
        {i.kind === 'plan' && i.taskId ? (
          <Link href={itemHref(base, i)} className={QUIET_LINK}>
            Task<span className="sr-only"> for {i.title}</span>
          </Link>
        ) : null}
        {i.reviewTaskId ? (
          <Link href={`${base}/tasks?task=${encodeURIComponent(i.reviewTaskId)}`} className={QUIET_LINK}>
            Review task<span className="sr-only"> for {i.title}</span>
          </Link>
        ) : null}
      </span>
    </li>
  );
}

/** Five stage columns. They scroll sideways inside the board on narrow screens, not the page. */
function Board({ items, base, onReview }) {
  const stages = useMemo(() => byStage(items), [items]);
  return (
    <div className="min-w-0 overflow-x-auto pb-2" role="region" aria-label="Posts by stage" tabIndex={0}>
      <div className="flex snap-x gap-3 xl:grid xl:grid-cols-5">
        {STAGES.map((s) => {
          const list = stages[s.value];
          const id = `stage-${s.value}`;
          return (
            <section
              key={s.value}
              aria-labelledby={id}
              className="flex w-[72vw] max-w-[300px] shrink-0 snap-start flex-col gap-2 rounded-xl bg-background-secondary-default p-2.5 sm:w-64 xl:w-auto xl:max-w-none"
            >
              <h2 id={id} className="flex items-center gap-2 px-1 text-body-semibold text-text-primary">
                <Dot stage={s.value} />
                {s.label}
                <span className="text-caption-1-regular text-text-secondary">{list.length}</span>
              </h2>
              {list.length ? (
                <ul className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto">
                  {list.map((i) => (
                    <ItemCard key={itemKey(i)} item={i} base={base} onReview={onReview} />
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-separator-border px-3 py-6 text-center text-caption-1-regular text-text-tertiary">
                  Nothing here
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** One item in a day cell: a dot on phones, dot + title from 640px. */
function DayItem({ item: i, base }) {
  const href = itemHref(base, i);
  const label = `${i.title || 'Untitled post'} (${stageOf(i.stage).label})`;
  const inner = (
    <>
      <Dot stage={i.stage} className="size-1.5" />
      <span aria-hidden className="hidden min-w-0 truncate sm:inline">
        {i.title || 'Untitled post'}
      </span>
    </>
  );
  const cls = 'flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-caption-2-regular text-text-primary sm:bg-background-secondary-default';
  return (
    <li className="min-w-0">
      {href ? (
        <Link href={href} title={label} aria-label={label} className={cx(cls, 'hover:bg-background-tertiary-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring')}>
          {inner}
        </Link>
      ) : (
        <span title={label} aria-label={label} role="img" className={cls}>
          {inner}
        </span>
      )}
    </li>
  );
}

/** The month grid (a table: weekday columns, one row per week), then on phones the month as a list. */
function Month({ items, month, setMonth, base }) {
  const weeks = useMemo(() => monthWeeks(month), [month]);
  const days = useMemo(() => byDay(items), [items]);
  const label = monthLabel(month);
  const inMonth = useMemo(
    () =>
      [...days.entries()]
        .filter(([ymd]) => ymd.startsWith(month))
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([ymd, list]) => list.map((i) => ({ ymd, i }))),
    [days, month],
  );
  const now = thisMonth();
  return (
    <section aria-labelledby="month-label" className={cx(CARD, 'flex flex-col gap-3 p-3 sm:p-4')}>
      <div className="flex items-center justify-between gap-2">
        <IconButton size="small" icon={RiArrowLeftSLine} aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))} />
        <div className="flex min-w-0 items-center gap-2">
          <h2 id="month-label" aria-live="polite" className="text-body-semibold text-text-primary">
            {label}
          </h2>
          {month !== now ? (
            <Button variant="ghost" size="xs" onClick={() => setMonth(now)}>
              Today
            </Button>
          ) : null}
        </div>
        <IconButton size="small" icon={RiArrowRightSLine} aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))} />
      </div>
      <table className="w-full table-fixed border-collapse text-left">
        <caption className="sr-only">Blog posts and plans in {label}</caption>
        <thead>
          <tr>
            {WEEKDAYS.map(([short, long]) => (
              <th key={short} scope="col" abbr={long} className="pb-1 text-center text-caption-2-medium text-text-secondary">
                {short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((cell, d) => {
                const list = cell ? days.get(cell.ymd) || [] : [];
                return (
                  <td key={d} className="h-[72px] border border-separator-border p-1 align-top sm:h-24">
                    {cell ? (
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className={cx('text-caption-2-regular', cell.ymd === istToday() ? 'font-semibold text-text-primary' : 'text-text-tertiary')}>
                          <span aria-hidden>{cell.day}</span>
                          <span className="sr-only">{`${cell.day} ${label}`}</span>
                        </span>
                        {list.length ? (
                          <ul className="flex min-w-0 flex-wrap gap-0.5 sm:flex-col sm:flex-nowrap">
                            {list.slice(0, 3).map((i) => (
                              <DayItem key={itemKey(i)} item={i} base={base} />
                            ))}
                            {list.length > 3 ? <li className="px-1 text-caption-2-regular text-text-secondary">+{list.length - 3}</li> : null}
                          </ul>
                        ) : null}
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {/* Phones: the day cells show dots only, so the month is listed in full below. */}
      <div className="sm:hidden">
        <h3 className="mb-2 text-caption-1-medium text-text-secondary">This month</h3>
        {inMonth.length ? (
          <ul className="flex flex-col divide-y divide-separator-border">
            {inMonth.map(({ ymd, i }) => {
              const href = itemHref(base, i);
              const s = stageOf(i.stage);
              return (
                <li key={itemKey(i)} className="flex min-w-0 items-center gap-2 py-2">
                  <span className="w-12 shrink-0 text-caption-1-regular text-text-secondary tabular-nums">{Number(ymd.slice(8))}</span>
                  <span className="min-w-0 flex-1 truncate text-body-regular">
                    {href ? (
                      <Link href={href} className="text-text-primary underline-offset-2 hover:underline">
                        {i.title || 'Untitled post'}
                      </Link>
                    ) : (
                      i.title || 'Untitled post'
                    )}
                  </span>
                  <Chip variant="caption" color={s.color}>
                    {s.label}
                  </Chip>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-caption-1-regular text-text-tertiary">Nothing this month.</p>
        )}
      </div>
    </section>
  );
}

const istToday = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

function PlanForm({ isOpen, onClose, onSaved }) {
  return (
    <FormDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Plan a post"
      description="It goes on the calendar as a task for the Marketing team, with the target date."
      initialValues={NEW_PLAN}
      validate={validatePlan}
      onSubmit={(v) => blogCalendarApi.plan({ title: v.title.trim(), date: v.date || '', notes: v.notes.trim() })}
      onSaved={onSaved}
      submitLabel="Add to the calendar"
      pendingLabel="Adding…"
    >
      {(form) => (
        <FormSection title="Post">
          <Input label="Working title" isRequired autoComplete="off" maxLength={200} {...form.field('title')} />
          <DateField label="Target publish date" value={form.values.date} onChange={(v) => form.setValue('date', v)} hint="Optional." />
          <div className="flex flex-col gap-1">
            <Textarea aria-label="Notes" rows={3} maxLength={2000} placeholder="Angle, keywords, who writes it" {...form.field('notes')} />
            <Hint>Notes go on the task.</Hint>
          </div>
        </FormSection>
      )}
    </FormDrawer>
  );
}

const isTherapist = (p) => p.type === 'psychologist';

function ReviewForm({ item, onClose, onSaved }) {
  return (
    <FormDrawer
      isOpen={Boolean(item)}
      onClose={onClose}
      title="Send for a clinical check"
      description={item ? `“${item.title}” goes to the therapist as a task with a read-only preview. They comment and mark it done.` : undefined}
      initialValues={{ therapist: '' }}
      validate={(v) => ({ therapist: v.therapist ? null : 'Pick a therapist.' })}
      onSubmit={(v) => blogCalendarApi.review({ blog_id: item.id, therapist: v.therapist })}
      onSaved={onSaved}
      submitLabel="Send"
      pendingLabel="Sending…"
    >
      {(form) => (
        <PeoplePicker
          label="Therapist"
          placeholder="Search therapists"
          filter={isTherapist}
          value={form.values.therapist}
          onChange={(v) => form.setValue('therapist', v)}
          error={form.errors.therapist}
        />
      )}
    </FormDrawer>
  );
}

/**
 * BlogCalendarPage: /marketing/blog-calendar (admin redesign S7.3; was
 * components/marketing/BlogCalendar.jsx). One request (GET /blog-calendar,
 * kept 30 s; again after a change or Refresh). Board (five stages) or Month
 * (a table, Sunday first), in the URL as ?view= and ?month=. Plan a post and
 * Send to a therapist open form drawers. PARITY.md maps the old page. Must
 * sit inside <Suspense>; KitPage is its own BoardRoot.
 */
export default function BlogCalendarPage() {
  const base = useDashBase();
  const f = useUrlFilters(BLOG_CALENDAR_SCHEMA);
  const view = f.filters.view === 'month' ? 'month' : 'board';
  const month = monthOrNow(f.filters.month);
  const data = useCachedLoad(...BLOG_CALENDAR_CACHE, fetchBlogCalendar);
  const items = data.data?.items;
  const [planning, setPlanning] = useState(false);
  const [reviewing, setReviewing] = useState(null);

  return (
    <KitPage
      title="Blog calendar"
      description="Planned, drafted, with a therapist for a clinical check, checked, published."
      actions={
        <>
          <SegmentedControl
            aria-label="View"
            selectedKeys={[view]}
            onSelectionChange={(keys) => {
              const next = [...keys][0];
              if (next) f.setFilter('view', next);
            }}
          >
            <SegmentedControlItem id="board">
              <span className="inline-flex items-center gap-1.5">
                <RiLayoutColumnLine className="size-4" aria-hidden />
                Board
              </span>
            </SegmentedControlItem>
            <SegmentedControlItem id="month">
              <span className="inline-flex items-center gap-1.5">
                <RiCalendarLine className="size-4" aria-hidden />
                Month
              </span>
            </SegmentedControlItem>
          </SegmentedControl>
          <Button variant="secondary" size="small" leadingIcon={RiRefreshLine} onClick={data.reload} disabled={data.isLoading}>
            Refresh
          </Button>
          <Button size="small" leadingIcon={RiAddLine} onClick={() => setPlanning(true)}>
            Plan a post
          </Button>
        </>
      }
    >
      {data.error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground">
          <span>{data.error.message || 'Couldn’t load the blog calendar.'}</span>
          <Button variant="secondary" size="small" onClick={data.reload}>
            Retry
          </Button>
        </div>
      ) : null}

      {!data.hasLoaded ? (
        data.error ? null : <PageSpinner label="Loading the blog calendar" />
      ) : view === 'month' ? (
        <Month items={items} month={month} setMonth={(m) => f.setFilter('month', m === thisMonth() ? '' : m)} base={base} />
      ) : (
        <Board items={items} base={base} onReview={setReviewing} />
      )}

      <p className="flex items-center gap-1.5 text-caption-1-regular text-text-secondary">
        <RiStethoscopeLine className="size-4 shrink-0" aria-hidden />
        A therapist gets a task with a read-only preview of the post; when they mark it done, the post moves to Checked.
      </p>

      <PlanForm
        isOpen={planning}
        onClose={() => setPlanning(false)}
        onSaved={() => {
          toast.success('Added to the calendar.');
          data.reload();
        }}
      />
      <ReviewForm
        item={reviewing}
        onClose={() => setReviewing(null)}
        onSaved={() => {
          toast.success('Sent to the therapist.');
          data.reload();
        }}
      />
    </KitPage>
  );
}
