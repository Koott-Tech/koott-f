'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { RiCheckLine, RiPlayCircleLine } from '@remixicon/react';
import { Button } from '@/components/board/base/buttons/button';
import { Chip } from '@/components/board/base/badges/chip';
import BoardRoot from '@/components/admin/BoardRoot';
import { useTour } from '../tour/TourProvider';
import { TOURS, isTourDone, markWhatsNewSeen, subscribeSeen } from '../tour/tours';

/**
 * The guide's content: what changed in the admin redesign, area by area.
 * `tour` / `step`: "Show me" starts that tour at that step.
 * `level`: how likely the change is to trip someone up (high, medium, low).
 */
export const SECTIONS = [
  {
    id: 'getting-around',
    title: 'Getting around',
    items: [
      {
        title: 'Admin and superadmin share one panel',
        level: 'medium',
        was: 'A separate superadmin area with its own menu.',
        now: '/superadmin opens /admin. Superadmin-only pages are in the same side menu. Old bookmarks still work and land on /admin addresses.',
      },
      {
        title: 'The side menu is grouped by job, and some pages were renamed',
        level: 'medium',
        was: 'A flat menu with Doctors, Users, Timeline and Today.',
        now: 'Groups like Daily work, Clients & sessions and Therapists. Doctors is Therapists, Users is Clients, and Today is part of Home. A client’s timeline is inside the client panel.',
        tour: 'getting-around',
        step: 1,
      },
      {
        title: 'Search finds pages, clients and bookings',
        level: 'low',
        now: 'Press ⌘K (Ctrl K on Windows) anywhere. Old page names still find the new pages.',
        tour: 'getting-around',
        step: 2,
      },
      {
        title: 'Inbox and notifications are two buttons',
        level: 'low',
        now: 'The bell is your notifications and task reminders. The envelope is the admin inbox: reschedule and refund requests and new applications.',
        tour: 'getting-around',
        step: 3,
      },
      {
        title: 'Icon buttons explain themselves',
        level: 'low',
        now: 'Rest the mouse on any icon button for a moment to see what it does, and its keyboard shortcut if it has one.',
      },
    ],
  },
  {
    id: 'home',
    title: 'Home',
    items: [
      {
        title: 'Numbers first, then today’s work',
        level: 'medium',
        was: 'A dashboard of totals with any date range, a Refresh button, Total Doctors and Recent activity.',
        now: 'One row of numbers for the period (compared with the period before), then today’s work: sessions, sessions to mark, leads to call, requests and overdue tasks. Then the lead funnel and therapist utilisation. Periods are 7, 30 or 90 days or this month.',
        tour: 'getting-around',
        step: 5,
      },
    ],
  },
  {
    id: 'bookings',
    title: 'Bookings',
    items: [
      {
        title: 'Status tabs are back above the list',
        level: 'high',
        was: 'Tabs for All, Upcoming, Completed, No Show, Cancelled, On Hold, Pending and Rescheduled.',
        now: 'Upcoming, Pending, Completed, No-show, Cancelled and All sit above the table, with Upcoming picked when you open the page. On hold and Rescheduled are in the Filters panel.',
        tour: 'bookings',
        step: 0,
      },
      {
        title: 'Other filters are in a side panel, and you can save views',
        level: 'medium',
        now: 'Platform, source, therapist and dates are in the Filters panel. Save filters you use often as a view, under the filters. After you use the same filters five times, the panel suggests saving them.',
        tour: 'bookings',
        step: 1,
      },
      {
        title: 'Actions moved into ⋮',
        level: 'high',
        was: 'A row of icon buttons on each booking.',
        now: 'One main action on the row. Edit, Reschedule, Transfer therapist, No-show, Put on hold, Cancel + refund, Delete, View feedback and Open Meet are under ⋮, on the row and in the booking panel.',
        tour: 'bookings',
        step: 4,
      },
      {
        title: 'Pop-ups became side panels',
        level: 'medium',
        now: 'Details, new booking, edit, reschedule and transfer open from the right, with the list still visible. Esc closes them.',
      },
      {
        title: 'One long list instead of pages',
        level: 'low',
        now: 'More rows load as you scroll. Export CSV exports every row that matches the filters, not just the ones on screen.',
      },
    ],
  },
  {
    id: 'actions',
    title: 'Actions that behave differently',
    items: [
      {
        title: 'No “Are you sure?” before No-show and On hold',
        level: 'high',
        was: 'A confirm pop-up first.',
        now: 'They happen on the click. A message shows Undo for 15 seconds (it stays while your mouse is on it), or press ⌘Z / Ctrl+Z. Mark complete works the same way.',
        tour: 'bookings',
        step: 5,
      },
      {
        title: 'Delete and refund ask you to type the name',
        level: 'medium',
        now: 'Delete, Cancel + refund and offboarding someone ask you to type the client’s or person’s name. Reschedule, Transfer and refunds can’t be undone.',
      },
    ],
  },
  {
    id: 'fresh',
    title: 'Fresh data',
    items: [
      {
        title: 'Lists don’t refresh on their own',
        level: 'high',
        was: 'Leads reloaded every minute and Rescheduling every 30 seconds.',
        now: 'Lists load when you open them and after your own changes. Bookings and Leads say how old they are, with Refresh next to it. Reload before acting on something time-sensitive.',
        tour: 'bookings',
        step: 3,
      },
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    items: [
      {
        title: 'Marketing tabs became pages in the side menu',
        level: 'medium',
        was: 'One page with a row of tabs and “Reports & more”.',
        now: 'Highlights, Real-time, Live feed, Traffic, Reports, Bookings & slots and Edit pages each have a menu item. The date range carries over between them.',
      },
      {
        title: 'Live pop-ups are gone',
        level: 'medium',
        now: 'Highlights has a live card, and Live feed is its own page with Pause.',
      },
    ],
  },
];

const LEVEL = {
  high: { label: 'Most likely to trip you up', color: 'rose' },
  medium: { label: 'Moved', color: 'orange' },
  low: { label: 'Good to know', color: 'neutral' },
};

/**
 * WhatsNewPage: /admin/whats-new. The guided tours on top, then what changed
 * area by area, with "Show me" on the items a tour points at. Opening it
 * marks this version of What's new as seen (the top bar's dot goes).
 */
export default function WhatsNewPage() {
  const { start } = useTour();
  useEffect(() => {
    markWhatsNewSeen();
  }, []);

  return (
    <BoardRoot>
      <div className="mx-auto flex max-w-3xl flex-col gap-8 p-4 sm:p-6">
        <header className="flex flex-col gap-1">
          <h1 className="text-title-1-semibold text-text-primary">What’s new</h1>
          <p className="text-body-regular text-text-secondary">
            The admin was redesigned. Most things moved rather than went away. Take a tour, or read what changed below.
          </p>
        </header>

        <section aria-labelledby="tours" className="flex flex-col gap-3">
          <h2 id="tours" className="text-title-3-semibold text-text-primary">
            Guided tours
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Object.entries(TOURS).map(([id, tour]) => (
              <li key={id} className="flex flex-col gap-3 rounded-2xl border border-accent-200 bg-accent-50 p-4">
                <div className="flex flex-col gap-1">
                  <span className="flex items-center gap-2 text-headline-semibold text-text-primary">
                    {tour.title}
                    <TourDoneChip id={id} />
                  </span>
                  <span className="text-body-regular text-text-secondary">{tour.blurb}</span>
                  <span className="text-caption-1-regular text-text-secondary">{tour.steps.length} steps · about a minute</span>
                </div>
                <Button size="small" leadingIcon={RiPlayCircleLine} className="self-start" onClick={() => start(id)}>
                  Start the tour
                </Button>
              </li>
            ))}
          </ul>
        </section>

        <nav aria-label="On this page" className="flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-full border border-border-button-default px-3 py-1 text-caption-1-medium text-text-secondary hover:bg-background-primary-hover hover:text-text-primary"
            >
              {s.title}
            </a>
          ))}
        </nav>

        {SECTIONS.map((section) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`} className="flex scroll-mt-20 flex-col gap-3">
            <h2 id={`${section.id}-h`} className="text-title-3-semibold text-text-primary">
              {section.title}
            </h2>
            <ul className="flex flex-col divide-y divide-separator-border rounded-2xl border border-separator-border bg-background-full">
              {section.items.map((item) => (
                <li key={item.title} className="flex flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-body-medium text-text-primary">{item.title}</h3>
                    <Chip variant="caption" color={LEVEL[item.level].color}>
                      {LEVEL[item.level].label}
                    </Chip>
                  </div>
                  {item.was ? (
                    <p className="text-body-regular text-text-secondary">
                      <span className="text-body-medium text-text-primary">Before: </span>
                      {item.was}
                    </p>
                  ) : null}
                  <p className="text-body-regular text-text-secondary">
                    <span className="text-body-medium text-text-primary">Now: </span>
                    {item.now}
                  </p>
                  {item.tour ? (
                    <Button
                      variant="secondary"
                      size="small"
                      leadingIcon={RiPlayCircleLine}
                      className="self-start"
                      onClick={() => start(item.tour, item.step ?? 0)}
                    >
                      Show me
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </BoardRoot>
  );
}

function TourDoneChip({ id }) {
  // localStorage isn't there on the server: false until hydrated.
  const done = useSyncExternalStore(subscribeSeen, () => isTourDone(id), () => false);
  if (!done) return null;
  return (
    <Chip variant="caption" color="lime">
      <RiCheckLine className="size-3.5" aria-hidden />
      Done
    </Chip>
  );
}
