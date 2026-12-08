// The admin's guided tours (What's new, 8 Dec 2026). Each step points at an
// element by `target` (a CSS selector, usually [data-tour="…"]); a step with
// no target, or whose target isn't on screen (a folded panel, a phone), shows
// as a card in the middle. `path` sends the tour to that page first.

/** Bump when the guide gets new content: the top bar's dot shows again. */
export const WHATS_NEW_VERSION = '2026-12-08';

export const TOURS = {
  'getting-around': {
    title: 'Getting around',
    blurb: 'The side menu, search, inbox and the new Home.',
    steps: [
      {
        path: '/admin',
        title: 'Welcome to the new admin',
        body: 'A one-minute walk through where things are now. Use Next and Back, or the → and ← keys. Esc ends the tour.',
      },
      {
        path: '/admin',
        target: '[data-tour="sidebar"]',
        title: 'The side menu, grouped by job',
        body: 'Daily work, Clients & sessions, Therapists, Growth and more. Some pages were renamed: Doctors is now Therapists, Users is now Clients, and Today is part of Home.',
      },
      {
        path: '/admin',
        target: '[data-tour="search"]',
        title: 'Search everything',
        body: 'Press ⌘K (Ctrl K on Windows) from anywhere to jump to a page, a client or a booking. The old page names still find the new pages.',
      },
      {
        path: '/admin',
        target: '[data-tour="notifications"]',
        title: 'Notifications',
        body: 'Your task reminders and alerts. The + next to it adds a task (or press T).',
      },
      {
        path: '/admin',
        target: '[data-tour="inbox"]',
        title: 'Inbox',
        body: 'Requests waiting for an admin: reschedules, refunds and new applications. The number is how many you haven’t seen.',
      },
      {
        path: '/admin',
        target: '[data-tour="home-numbers"]',
        title: 'The period at a glance',
        body: 'Bookings, revenue, new clients and more, each compared with the period before. Pick 7, 30 or 90 days or this month above it.',
      },
      {
        path: '/admin',
        target: '[data-tour="home-queue"]',
        title: 'Today’s work',
        body: 'Sessions today, sessions to mark, leads to call, requests and overdue tasks. Click a row to act on it.',
      },
      {
        path: '/admin',
        target: '[data-tour="whats-new"]',
        title: 'Come back any time',
        body: 'What’s new has the full guide and these tours. Tip: rest the mouse on any icon button for a moment to see what it does and its shortcut.',
      },
    ],
  },
  bookings: {
    title: 'Bookings',
    blurb: 'Status tabs, filters, saved views and the actions on a booking.',
    steps: [
      {
        path: '/admin/bookings',
        target: '[data-tour="bookings-status"]',
        title: 'Upcoming first',
        body: 'The list opens on Upcoming sessions. Switch to Pending, Completed, No-show, Cancelled or All here: these are the old tabs.',
      },
      {
        path: '/admin/bookings',
        target: '[data-tour="filters"]',
        title: 'More filters',
        body: 'Platform, source, therapist and dates are in the Filters panel. “Clear all” puts everything back.',
      },
      {
        path: '/admin/bookings',
        target: '[data-tour="saved-views"]',
        title: 'Save a view',
        body: 'Use the same filters often? Save them under the filters and they’re one click away. After you’ve used the same filters five times, the panel suggests it.',
      },
      {
        path: '/admin/bookings',
        target: '[data-tour="updated-ago"]',
        title: 'Lists don’t refresh on their own',
        body: 'This says how old the list is. Press Refresh before acting on something time-sensitive.',
      },
      {
        path: '/admin/bookings',
        target: 'table[aria-label="Bookings"]',
        title: 'Open a booking',
        body: 'Click a row (or move with J and K, then Enter) to open it on the right. The main action is on the row; Edit, Reschedule, Transfer, No-show, Cancel + refund and Delete are under ⋮.',
      },
      {
        path: '/admin/bookings',
        title: 'Undo instead of “Are you sure?”',
        body: 'No-show, Put on hold and Mark complete happen on the click. A message shows Undo for 15 seconds (or press ⌘Z / Ctrl+Z). Delete and Cancel + refund ask you to type the client’s name first.',
      },
    ],
  },
};

const seenListeners = new Set();
const DONE_KEY = (id) => `koott.admin.tour.${id}.done`;
const SEEN_KEY = 'koott.admin.whatsNew.seen';

function store() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function markTourDone(id) {
  store()?.setItem(DONE_KEY(id), '1');
  seenListeners.forEach((fn) => fn());
}

export function isTourDone(id) {
  return store()?.getItem(DONE_KEY(id)) === '1';
}

export function subscribeSeen(fn) {
  seenListeners.add(fn);
  return () => seenListeners.delete(fn);
}

/** True once the person has opened this version of What's new. */
export function hasSeenWhatsNew() {
  return store()?.getItem(SEEN_KEY) === WHATS_NEW_VERSION;
}

export function markWhatsNewSeen() {
  store()?.setItem(SEEN_KEY, WHATS_NEW_VERSION);
  seenListeners.forEach((fn) => fn());
}

const INTRO_KEY = 'koott.admin.whatsNew.intro';

/** True once the person has dismissed this version's first-visit intro. */
export function hasSeenIntro() {
  return store()?.getItem(INTRO_KEY) === WHATS_NEW_VERSION;
}

export function markIntroSeen() {
  store()?.setItem(INTRO_KEY, WHATS_NEW_VERSION);
  seenListeners.forEach((fn) => fn());
}
