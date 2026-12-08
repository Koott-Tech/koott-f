/**
 * The admin navigation, in one place (admin redesign S1.1, decisions D1, D2, D12).
 *
 * The sidebar, the top bar's breadcrumb, the ⌘K palette's "Go to" list and the
 * phone tab bar all read this file. /admin, /superadmin and /marketing (D21,
 * S7.1) use it: one shell, with items gated by role.
 *
 * Marketing: the marketing role sees only its own three groups (Analytics,
 * Content, Work). Admins and superadmins see the analytics items, plus Blog
 * calendar and Event results (S7.3; no /admin version), as a "Marketing"
 * group (roleLabels). The other marketing content and work pages are the
 * same pages they already have under /admin (Blogs, Event pages, Events,
 * Assessment pages, Lead sources, Tasks), so those stay out of their nav but
 * keep their title (titleRoles) when an admin opens the /marketing URL. An
 * href (and its icon) may sit in two groups only when no role sees both.
 *
 * Each item is { label, href, icon, roles, countKey }:
 * - icon: a Remix icon component. Each item has its own; no icon is used twice.
 * - roles: who sees the item. Defaults to the group's roles.
 * - countKey: the field of GET /admin/nav-counts (S1.4) shown as a badge.
 * - planned: the page is not built yet. The item is kept here so its place is
 *   decided, but navFor() leaves it out until the page exists.
 * - exact: the item owns only its own path, not the paths under it (Home).
 * - titleRoles: who gets the item's title in the top bar when they open its
 *   page, if wider than roles (the page itself says who may use it).
 *
 * A group may carry roleLabels: { [role]: label } to name itself differently
 * for some roles (the marketing Analytics group is "Marketing" for admins).
 */
import {
  RiHome5Line,
  RiTaskLine,
  RiInboxLine,
  RiCalendarEventLine,
  RiGroupLine,
  RiCalendarScheduleLine,
  RiSurveyLine,
  RiStethoscopeLine,
  RiTeamLine,
  RiCalendarCheckLine,
  RiUserAddLine,
  RiPhoneLine,
  RiPieChartLine,
  RiCoupon3Line,
  RiTicket2Line,
  RiContactsBook2Line,
  RiOrganizationChart,
  RiGraduationCapLine,
  RiBriefcaseLine,
  RiFolder3Line,
  RiShieldKeyholeLine,
  RiArticleLine,
  RiUserSearchLine,
  RiPagesLine,
  RiQuestionnaireLine,
  RiParentLine,
  RiAlarmWarningLine,
  RiFileListLine,
  RiLineChartLine,
  RiFocus3Line,
  RiCalendar2Line,
  RiWallet3Line,
  RiUserStarLine,
  RiGroup2Line,
  RiReceiptLine,
  RiArrowUpCircleLine,
  RiFundsLine,
  RiScales3Line,
  RiBuilding2Line,
  RiBankLine,
  RiDashboardLine,
  RiVideoChatLine,
  RiFileList3Line,
  RiTimeLine,
  RiMessage3Line,
  RiNotification3Line,
  RiSettings3Line,
  RiSearchLine,
  RiMenuLine,
  RiBarChartBoxLine,
  RiPulseLine,
  RiLiveLine,
  RiRouteLine,
  RiFileChartLine,
  RiCalendarTodoLine,
  RiEditBoxLine,
  RiDonutChartLine,
  RiQuillPenLine,
  RiCalendarLine,
  RiLayoutMasonryLine,
  RiUserFollowLine,
  RiTrophyLine,
  RiClipboardLine,
  RiCheckboxMultipleLine,
} from '@remixicon/react';

export const ADMIN = ['admin', 'superadmin'];
export const SUPERADMIN = ['superadmin'];
export const MARKETING = ['marketing'];
const MARKETING_AND_ADMIN = ['marketing', ...ADMIN];

/** The badge counts GET /admin/nav-counts returns (S1.4). */
export const COUNT_KEYS = ['tasksOpen', 'inboxUnread', 'rescheduleRequests', 'leadsToCall', 'sessionsToMark'];

export const NAV_GROUPS = [
  {
    id: 'daily',
    label: 'Daily work',
    roles: ADMIN,
    items: [
      // Home took over Today in S3.3: /admin/today redirects here.
      { label: 'Home', href: '/admin', icon: RiHome5Line, exact: true },
      { label: 'Tasks', href: '/admin/tasks', icon: RiTaskLine, countKey: 'tasksOpen' },
      { label: 'Inbox', href: '/admin/inbox', icon: RiInboxLine, countKey: 'inboxUnread', planned: 'S1.5' },
    ],
  },
  {
    id: 'clients',
    label: 'Clients & sessions',
    roles: ADMIN,
    items: [
      { label: 'Bookings', href: '/admin/bookings', icon: RiCalendarEventLine, countKey: 'sessionsToMark' },
      // The Clients page keeps the old Users page's URL. Each client opens in a
      // drawer (D11, S3.2), which also replaced the Client timeline page
      // (/admin/timeline now redirects here).
      { label: 'Clients', href: '/admin/users', icon: RiGroupLine },
      { label: 'Rescheduling', href: '/admin/rescheduling', icon: RiCalendarScheduleLine, countKey: 'rescheduleRequests' },
      { label: 'Assessment sessions', href: '/admin/assessment-sessions', icon: RiSurveyLine },
    ],
  },
  {
    id: 'therapists',
    label: 'Therapists',
    roles: ADMIN,
    items: [
      { label: 'Therapists', href: '/admin/therapists', icon: RiStethoscopeLine },
      { label: 'Groups', href: '/admin/therapist-groups', icon: RiTeamLine },
      { label: 'Calendar sync', href: '/admin/calendar', icon: RiCalendarCheckLine },
      { label: 'Onboarding', href: '/admin/therapist-onboarding', icon: RiUserAddLine },
    ],
  },
  {
    id: 'growth',
    label: 'Growth',
    roles: ADMIN,
    items: [
      { label: 'Leads', href: '/admin/leads', icon: RiPhoneLine, countKey: 'leadsToCall' },
      { label: 'Lead sources', href: '/admin/lead-sources', icon: RiPieChartLine },
      { label: 'Coupons', href: '/admin/coupons', icon: RiCoupon3Line },
      { label: 'Events', href: '/admin/events', icon: RiTicket2Line },
    ],
  },
  // ----- /marketing (D21, S7.1) ---------------------------------------------
  // Each analytics section is its own route (S7.2, D22); the old dashboard's
  // /marketing/sections?section= links redirect to them (next.config.mjs).
  {
    id: 'marketing',
    label: 'Analytics',
    roleLabels: { admin: 'Marketing', superadmin: 'Marketing' },
    roles: MARKETING_AND_ADMIN,
    items: [
      { label: 'Highlights', href: '/marketing', icon: RiBarChartBoxLine, exact: true },
      { label: 'Real-time', href: '/marketing/real-time', icon: RiPulseLine },
      { label: 'Live feed', href: '/marketing/live', icon: RiLiveLine },
      { label: 'Traffic', href: '/marketing/traffic', icon: RiRouteLine },
      { label: 'Reports', href: '/marketing/reports', icon: RiFileChartLine },
      { label: 'Bookings & slots', href: '/marketing/bookings', icon: RiCalendarTodoLine },
      { label: 'Edit pages', href: '/marketing/pages', icon: RiEditBoxLine },
      // Admins have this page at /admin/lead-sources.
      { label: 'Lead sources', href: '/marketing/lead-sources', icon: RiDonutChartLine, roles: MARKETING, titleRoles: ADMIN },
      // S7.3: no /admin version of these two, so admins get them here. The
      // marketing role has them in its Content group (the same href and icon;
      // no role sees both).
      { label: 'Blog calendar', href: '/marketing/blog-calendar', icon: RiCalendarLine, roles: ADMIN },
      { label: 'Event results', href: '/marketing/event-results', icon: RiTrophyLine, roles: ADMIN },
    ],
  },
  {
    // The same pages admins have under /admin (Blogs, Event pages, Events,
    // Assessment pages), plus Blog calendar and Event results (admins have
    // those two in their "Marketing" group). Marketing only.
    id: 'marketing-content',
    label: 'Content',
    roles: MARKETING,
    items: [
      { label: 'Blog', href: '/marketing/blogs', icon: RiQuillPenLine, titleRoles: ADMIN },
      { label: 'Blog calendar', href: '/marketing/blog-calendar', icon: RiCalendarLine },
      { label: 'Event pages', href: '/marketing/events-cms', icon: RiLayoutMasonryLine, titleRoles: ADMIN },
      { label: 'Event registrations', href: '/marketing/event-registrations', icon: RiUserFollowLine, titleRoles: ADMIN },
      { label: 'Event results', href: '/marketing/event-results', icon: RiTrophyLine },
      { label: 'Assessments', href: '/marketing/assessments', icon: RiClipboardLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'marketing-work',
    label: 'Work',
    roles: MARKETING,
    items: [
      { label: 'Tasks', href: '/marketing/tasks', icon: RiCheckboxMultipleLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'team',
    label: 'Team',
    roles: ADMIN,
    items: [
      { label: 'People', href: '/admin/people', icon: RiContactsBook2Line },
      { label: 'Teams', href: '/admin/teams', icon: RiOrganizationChart },
      { label: 'Training', href: '/admin/training', icon: RiGraduationCapLine },
      { label: 'Job applications', href: '/admin/applications', icon: RiBriefcaseLine },
      { label: 'Documents', href: '/admin/documents', icon: RiFolder3Line },
      // Phase 4: superadmins only (the page shows "Superadmins only" to anyone else).
      // Admins don't see the item but still get its title if they open the page.
      { label: 'Roles & access', href: '/admin/roles', icon: RiShieldKeyholeLine, roles: SUPERADMIN, titleRoles: ADMIN },
    ],
  },
  {
    id: 'content',
    label: 'Content',
    roles: ADMIN,
    items: [
      { label: 'Blogs', href: '/admin/blogs', icon: RiArticleLine },
      { label: 'Careers', href: '/admin/careers', icon: RiUserSearchLine },
      { label: 'Event pages', href: '/admin/events-cms', icon: RiPagesLine },
      { label: 'Assessment pages', href: '/superadmin/assessments', icon: RiQuestionnaireLine, roles: SUPERADMIN },
      { label: 'Better Parenting', href: '/superadmin/better-parenting', icon: RiParentLine, roles: SUPERADMIN },
    ],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    roles: ADMIN,
    items: [
      { label: 'Safety alerts', href: '/admin/safety', icon: RiAlarmWarningLine },
      { label: 'Access log', href: '/admin/access-log', icon: RiFileListLine },
    ],
  },
  {
    id: 'finance',
    label: 'Finance',
    roles: SUPERADMIN,
    items: [
      { label: 'Finance overview', href: '/superadmin/finance', icon: RiLineChartLine },
      { label: 'Targets & forecast', href: '/superadmin/finance/targets', icon: RiFocus3Line },
      { label: 'Session revenue', href: '/superadmin/finance/sessions', icon: RiCalendar2Line },
      { label: 'Payouts', href: '/superadmin/finance/payouts', icon: RiWallet3Line },
      { label: 'Therapist earnings', href: '/superadmin/finance/doctors', icon: RiUserStarLine },
      { label: 'Group earnings', href: '/superadmin/finance/groups', icon: RiGroup2Line },
      { label: 'Expenses', href: '/superadmin/finance/expenses', icon: RiReceiptLine },
      { label: 'Income', href: '/superadmin/finance/income', icon: RiArrowUpCircleLine },
      { label: 'Profit & loss', href: '/superadmin/finance/profit-loss', icon: RiFundsLine },
      { label: 'Balance sheet', href: '/superadmin/finance/balance-sheet', icon: RiScales3Line },
      { label: 'Fixed assets', href: '/superadmin/finance/assets', icon: RiBuilding2Line },
      { label: 'TDS', href: '/superadmin/finance/tds', icon: RiBankLine },
    ],
  },
  {
    id: 'psychologist',
    label: 'Psychologist',
    roles: SUPERADMIN,
    items: [
      { label: 'Psychologist overview', href: '/superadmin/psychologist', icon: RiDashboardLine },
      { label: 'My sessions', href: '/superadmin/psychologist/sessions', icon: RiVideoChatLine },
      { label: 'My assessments', href: '/superadmin/psychologist/assessments', icon: RiFileList3Line },
      { label: 'Availability', href: '/superadmin/psychologist/availability', icon: RiTimeLine },
      { label: 'Messages', href: '/superadmin/psychologist/messages', icon: RiMessage3Line },
      { label: 'Notifications', href: '/superadmin/psychologist/notifications', icon: RiNotification3Line },
      { label: 'Settings', href: '/superadmin/psychologist/settings', icon: RiSettings3Line },
    ],
  },
];

/**
 * Pages that are not in the sidebar but still need a title in the top bar
 * (pageTitleFor). Each is { label, href, roles, group? }; like nav items, a
 * route owns the paths under it, and the longest href wins.
 */
export const HIDDEN_ROUTES = [
  { label: 'What’s new', href: '/admin/whats-new', roles: ADMIN },
  { label: 'BoardUI kit', href: '/admin/kit', roles: ADMIN },
  { label: 'Table demo', href: '/admin/kit/table', roles: ADMIN, group: 'BoardUI kit' },
  // S7.3: the Assessment pages and Better Parenting lists (and their
  // builders) also answer at /admin; the nav items are under /superadmin.
  { label: 'Assessment pages', href: '/admin/assessments', roles: ADMIN, group: 'Content' },
  { label: 'Better Parenting', href: '/admin/better-parenting', roles: ADMIN, group: 'Content' },
];

/**
 * Phone tab bar (D15, S1.7). Search opens the ⌘K palette and More opens the
 * full nav as a left drawer, so those two are actions, not links. exact: the
 * tab is current on its own path only (Home, Highlights).
 */
export const MOBILE_TABS = [
  { label: 'Home', href: '/admin', icon: RiHome5Line, exact: true },
  { label: 'Bookings', href: '/admin/bookings', icon: RiCalendarEventLine, countKey: 'sessionsToMark' },
  { label: 'Leads', href: '/admin/leads', icon: RiPhoneLine, countKey: 'leadsToCall' },
  { label: 'Search', action: 'search', icon: RiSearchLine },
  { label: 'More', action: 'more', icon: RiMenuLine },
];

/** The marketing role's phone tabs (S7.1). No counts: marketing gets no nav-counts. */
export const MARKETING_MOBILE_TABS = [
  { label: 'Highlights', href: '/marketing', icon: RiBarChartBoxLine, exact: true },
  { label: 'Blog', href: '/marketing/blogs', icon: RiQuillPenLine },
  { label: 'Tasks', href: '/marketing/tasks', icon: RiCheckboxMultipleLine },
  { label: 'Search', action: 'search', icon: RiSearchLine },
  { label: 'More', action: 'more', icon: RiMenuLine },
];

/** The phone tabs for a role: marketing's own, else the admin ones. */
export function mobileTabsFor(role) {
  return role === 'marketing' ? MARKETING_MOBILE_TABS : MOBILE_TABS;
}

/** Where the shell's logo goes for a role: their own dashboard's first page. */
export function homeFor(role) {
  return role === 'marketing' ? '/marketing' : '/admin';
}

const allowed = (roles, role) => Boolean(role) && roles.includes(role);
const itemRoles = (item, group) => item.roles || group.roles;
const groupLabel = (group, role) => group.roleLabels?.[role] || group.label;

/**
 * The groups and items a role sees, without planned pages and without empty
 * groups. Pass { includePlanned: true } to keep planned pages (for the kit).
 */
export function navFor(role, { includePlanned = false } = {}) {
  return NAV_GROUPS
    .filter((g) => allowed(g.roles, role))
    .map((g) => ({
      ...g,
      label: groupLabel(g, role),
      items: g.items
        .filter((i) => allowed(itemRoles(i, g), role) && (includePlanned || !i.planned))
        .map((i) => ({ ...i, roles: itemRoles(i, g) })),
    }))
    .filter((g) => g.items.length > 0);
}

/** Every item a role sees, each with its group's label (for ⌘K "Go to"). */
export function flatNavFor(role, options) {
  return navFor(role, options).flatMap((g) => g.items.map((i) => ({ ...i, group: g.label, groupId: g.id })));
}

const normPath = (pathname) => (pathname || '').replace(/\/+$/, '') || '/';
const owns = (item, path) => path === item.href || (!item.exact && path.startsWith(`${item.href}/`));

function longestOwner(items, path) {
  let best = null;
  for (const item of items) {
    if (owns(item, path) && (!best || item.href.length > best.href.length)) best = item;
  }
  return best;
}

/**
 * The item that owns a path, for the active state and the breadcrumb: the
 * longest href that is the path or a parent of it, so /admin/bookings/123
 * matches Bookings. Home is exact: it matches /admin only, so a page outside
 * the nav (the kit, an old URL) has no active item. Returns { group, item }
 * or null.
 */
export function matchNav(pathname, role) {
  const best = longestOwner(flatNavFor(role), normPath(pathname));
  return best ? { group: best.group, item: best } : null;
}

/**
 * Like matchNav, but for the top bar's title: an item also matches for the
 * roles in its titleRoles, so an admin who opens /admin/roles gets "Roles &
 * access" without the item showing in their nav. Returns { group, item } or null.
 */
export function matchNavTitle(pathname, role) {
  const items = NAV_GROUPS.flatMap((g) => g.items
    .filter((i) => !i.planned && (allowed(itemRoles(i, g), role) || allowed(i.titleRoles || [], role)))
    .map((i) => ({ ...i, roles: itemRoles(i, g), group: groupLabel(g, role), groupId: g.id })));
  const best = longestOwner(items, normPath(pathname));
  return best ? { group: best.group, item: best } : null;
}

/** The hidden route (HIDDEN_ROUTES) that owns a path for this role, or null. */
export function matchHiddenRoute(pathname, role) {
  const routes = HIDDEN_ROUTES.filter((r) => allowed(r.roles, role));
  return longestOwner(routes, normPath(pathname));
}
