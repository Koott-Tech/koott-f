/**
 * The admin navigation, in one place (admin redesign S1.1, decisions D1, D2, D12).
 *
 * The sidebar, the top bar's breadcrumb, the ⌘K palette's "Go to" list and the
 * phone tab bar all read this file. Every staff portal uses it (/admin,
 * /superadmin and /marketing since D21/S7.1; /finance, /hr, /operations,
 * /staff and /psychologist since story 16.1, PG-07): one shell, with items
 * gated by role. Each of those five roles has its own menu, the one its old
 * layout drew (same labels, order, groups and group names); admins and
 * superadmins who open those portals keep their own menu and get the page's
 * title through titleRoles.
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
 * - icon: a Remix icon component. No icon is used twice in a role's menu, and
 *   an href in two roles' menus has the same icon in both.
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
 * A group's label may be null: the menu then draws its items with no title
 * (Operations' Today, the Staff, Finance and Psychologist menus).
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
  RiSearchEyeLine,
  RiUserSettingsLine,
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
  RiUserLine,
  RiFileTextLine,
  RiMoneyRupeeCircleLine,
  RiHistoryLine,
  RiPriceTag3Line,
} from '@remixicon/react';
import { dashboardFor } from '@/lib/staffRoles';

export const ADMIN = ['admin', 'superadmin'];
export const SUPERADMIN = ['superadmin'];
export const MARKETING = ['marketing'];
const MARKETING_AND_ADMIN = ['marketing', ...ADMIN];
// The five roles whose portals joined the shell in story 16.1.
export const FINANCE = ['finance'];
export const HR = ['hr'];
export const OPERATIONS = ['operations'];
export const STAFF = ['staff'];
export const PSYCHOLOGIST = ['psychologist'];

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
      // Story 5.3: HR suggests a price, Admin approves it.
      { label: 'Price suggestions', href: '/admin/price-suggestions', icon: RiMoneyRupeeCircleLine },
      // Therapists change their own public profile, HR or Admin approves it.
      { label: 'Profile changes', href: '/admin/profile-changes', icon: RiUserSettingsLine },
      { label: 'Concerns', href: '/admin/concerns', icon: RiSearchEyeLine },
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
      // Story 8.1: the plans the Pricing page sells (admins and superadmins; a price is money).
      { label: 'Plans', href: '/admin/plans', icon: RiPriceTag3Line },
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
      // Superadmins only in the menu; admins who open the page still get its
      // title (story 9.2: /superadmin/assessments and /superadmin/better-parenting
      // are 308s to these pages in next.config.mjs).
      { label: 'Assessment pages', href: '/admin/assessments', icon: RiQuestionnaireLine, roles: SUPERADMIN, titleRoles: ADMIN },
      { label: 'Better Parenting', href: '/admin/better-parenting', icon: RiParentLine, roles: SUPERADMIN, titleRoles: ADMIN },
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
    // Story 16.1 (K1): the superadmin's Finance and Psychologist items open the
    // portals' own pages (/superadmin/finance/* and /superadmin/psychologist/*
    // are 308s to them in next.config.mjs). The overviews own their own path
    // only, so a portal page outside this menu (Receipts, Tasks) has no active
    // item and takes its title from the portal role's menu.
    id: 'finance',
    label: 'Finance',
    roles: SUPERADMIN,
    items: [
      { label: 'Finance overview', href: '/finance', icon: RiLineChartLine, exact: true },
      { label: 'Targets & forecast', href: '/finance/targets', icon: RiFocus3Line },
      { label: 'Session revenue', href: '/finance/sessions', icon: RiCalendar2Line },
      { label: 'Payouts', href: '/finance/payouts', icon: RiWallet3Line },
      { label: 'Therapist earnings', href: '/finance/doctors', icon: RiUserStarLine },
      { label: 'Group earnings', href: '/finance/groups', icon: RiGroup2Line },
      { label: 'Expenses', href: '/finance/expenses', icon: RiReceiptLine },
      { label: 'Income', href: '/finance/income', icon: RiArrowUpCircleLine },
      { label: 'Profit & loss', href: '/finance/profit-loss', icon: RiFundsLine },
      { label: 'Balance sheet', href: '/finance/balance-sheet', icon: RiScales3Line },
      { label: 'Fixed assets', href: '/finance/assets', icon: RiBuilding2Line },
      { label: 'TDS', href: '/finance/tds', icon: RiBankLine },
    ],
  },
  {
    // A psychologist opens the four pages outside its own menu by address
    // (9.3, OQ-6): titleRoles gives them their title there.
    id: 'psychologist',
    label: 'Psychologist',
    roles: SUPERADMIN,
    items: [
      { label: 'Psychologist overview', href: '/psychologist', icon: RiDashboardLine, exact: true, titleRoles: PSYCHOLOGIST },
      { label: 'My sessions', href: '/psychologist/sessions', icon: RiVideoChatLine, titleRoles: PSYCHOLOGIST },
      { label: 'My assessments', href: '/psychologist/assessments', icon: RiFileList3Line, titleRoles: PSYCHOLOGIST },
      { label: 'Availability', href: '/psychologist/availability', icon: RiTimeLine, titleRoles: PSYCHOLOGIST },
      { label: 'Messages', href: '/psychologist/messages', icon: RiMessage3Line, titleRoles: PSYCHOLOGIST },
      { label: 'Notifications', href: '/psychologist/notifications', icon: RiNotification3Line, titleRoles: PSYCHOLOGIST },
      { label: 'Settings', href: '/psychologist/settings', icon: RiSettings3Line, titleRoles: PSYCHOLOGIST },
    ],
  },

  // ----- The other portals' own menus (story 16.1, PG-07) -------------------
  // Each is the menu its old layout drew: the same labels, order, groups and
  // group names (null where the old menu had none). Admins and superadmins
  // keep their own menu in these portals; titleRoles gives them the page's
  // title (PORTAL_ROLES in lib/staffRoles says who may open each portal).
  // These come after the superadmin groups, so where a superadmin item and one
  // of these share an href, the superadmin's label wins its title.
  {
    id: 'finance-role',
    label: null,
    roles: FINANCE,
    items: [
      { label: 'Dashboard', href: '/finance', icon: RiLineChartLine, exact: true, titleRoles: ADMIN },
      { label: 'Targets & Forecast', href: '/finance/targets', icon: RiFocus3Line, titleRoles: ADMIN },
      { label: 'Sessions', href: '/finance/sessions', icon: RiCalendar2Line, titleRoles: ADMIN },
      { label: 'Doctors', href: '/finance/doctors', icon: RiUserStarLine, titleRoles: ADMIN },
      { label: 'Groups', href: '/finance/groups', icon: RiGroup2Line, titleRoles: ADMIN },
      { label: 'Users', href: '/finance/users', icon: RiUserLine, titleRoles: ADMIN },
      { label: 'Expenses', href: '/finance/expenses', icon: RiReceiptLine, titleRoles: ADMIN },
      { label: 'Profit & Loss', href: '/finance/profit-loss', icon: RiFundsLine, titleRoles: ADMIN },
      { label: 'Balance Sheet', href: '/finance/balance-sheet', icon: RiScales3Line, titleRoles: ADMIN },
      { label: 'Fixed Assets', href: '/finance/assets', icon: RiBuilding2Line, titleRoles: ADMIN },
      { label: 'TDS', href: '/finance/tds', icon: RiBankLine, titleRoles: ADMIN },
      { label: 'Income', href: '/finance/income', icon: RiArrowUpCircleLine, titleRoles: ADMIN },
      { label: 'Payouts', href: '/finance/payouts', icon: RiWallet3Line, titleRoles: ADMIN },
      { label: 'Receipts', href: '/finance/receipts', icon: RiFileTextLine, titleRoles: ADMIN },
      { label: 'Salaries', href: '/finance/salaries', icon: RiMoneyRupeeCircleLine, titleRoles: ADMIN },
      { label: 'Tasks', href: '/finance/tasks', icon: RiTaskLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'hr-people',
    label: 'People',
    roles: HR,
    items: [
      { label: 'People', href: '/hr', icon: RiContactsBook2Line, exact: true, titleRoles: ADMIN },
      { label: 'Teams', href: '/hr/teams', icon: RiOrganizationChart, titleRoles: ADMIN },
      { label: 'Documents', href: '/hr/documents', icon: RiFolder3Line, titleRoles: ADMIN },
    ],
  },
  {
    id: 'hr-therapists',
    label: 'Therapists',
    roles: HR,
    items: [
      { label: 'Onboarding progress', href: '/hr/onboarding', icon: RiUserAddLine, titleRoles: ADMIN },
      { label: 'Therapists', href: '/hr/therapists', icon: RiStethoscopeLine, titleRoles: ADMIN },
      { label: 'Price suggestions', href: '/hr/price-suggestions', icon: RiMoneyRupeeCircleLine, titleRoles: ADMIN },
      { label: 'Profile changes', href: '/hr/profile-changes', icon: RiUserSettingsLine, titleRoles: ADMIN },
      { label: 'Concerns', href: '/hr/concerns', icon: RiSearchEyeLine, titleRoles: ADMIN },
      { label: 'Therapist groups', href: '/hr/therapist-groups', icon: RiTeamLine, titleRoles: ADMIN },
      { label: 'Calendar sync', href: '/hr/calendar', icon: RiCalendarCheckLine, titleRoles: ADMIN },
      { label: 'Training', href: '/hr/training', icon: RiGraduationCapLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'hr-hiring',
    label: 'Hiring',
    roles: HR,
    items: [
      { label: 'Job postings', href: '/hr/careers', icon: RiUserSearchLine, titleRoles: ADMIN },
      { label: 'Applications', href: '/hr/applications', icon: RiBriefcaseLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'hr-work',
    label: 'Work',
    roles: HR,
    items: [
      { label: 'Tasks', href: '/hr/tasks', icon: RiTaskLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'operations-today',
    label: null,
    roles: OPERATIONS,
    items: [
      { label: 'Today', href: '/operations', icon: RiHome5Line, exact: true, titleRoles: ADMIN },
    ],
  },
  {
    id: 'operations-leads',
    label: 'Leads',
    roles: OPERATIONS,
    items: [
      { label: 'Leads', href: '/operations/leads', icon: RiPhoneLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'operations-clients',
    label: 'Clients & sessions',
    roles: OPERATIONS,
    items: [
      { label: 'Clients', href: '/operations/clients', icon: RiGroupLine, titleRoles: ADMIN },
      { label: 'Client timeline', href: '/operations/timeline', icon: RiHistoryLine, titleRoles: ADMIN },
      { label: 'Bookings & sessions', href: '/operations/bookings', icon: RiCalendarEventLine, titleRoles: ADMIN },
      { label: 'Rescheduling', href: '/operations/rescheduling', icon: RiCalendarScheduleLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'operations-work',
    label: 'Work',
    roles: OPERATIONS,
    items: [
      { label: 'Tasks', href: '/operations/tasks', icon: RiTaskLine, titleRoles: ADMIN },
    ],
  },
  {
    id: 'staff',
    label: null,
    roles: STAFF,
    items: [
      { label: 'My tasks', href: '/staff', icon: RiTaskLine, exact: true, titleRoles: ADMIN },
      { label: 'Training', href: '/staff/training', icon: RiGraduationCapLine, titleRoles: ADMIN },
      { label: 'My documents', href: '/staff/documents', icon: RiFolder3Line, titleRoles: ADMIN },
    ],
  },
  {
    // The psychologist's own six (story 9.3 pins them; Q11, OQ-6; My profile since 2 January 2027). Their other
    // pages open by address and take their title from the superadmin's items.
    id: 'psychologist-role',
    label: null,
    roles: PSYCHOLOGIST,
    items: [
      { label: 'Dashboard', href: '/psychologist', icon: RiDashboardLine, exact: true, titleRoles: SUPERADMIN },
      { label: 'Sessions', href: '/psychologist/sessions', icon: RiVideoChatLine, titleRoles: SUPERADMIN },
      { label: 'Tasks', href: '/psychologist/tasks', icon: RiTaskLine, titleRoles: SUPERADMIN },
      { label: 'My profile', href: '/psychologist/profile', icon: RiUserSettingsLine, titleRoles: SUPERADMIN },
      { label: 'Training', href: '/psychologist/training', icon: RiGraduationCapLine, titleRoles: SUPERADMIN },
      { label: 'Settings', href: '/psychologist/settings', icon: RiSettings3Line, titleRoles: SUPERADMIN },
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
  // A blog draft a therapist is asked to review (its task links here).
  { label: 'Blog review', href: '/psychologist/blog-review', roles: [...PSYCHOLOGIST, ...SUPERADMIN] },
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

const SEARCH_TAB = { label: 'Search', action: 'search', icon: RiSearchLine };
const MORE_TAB = { label: 'More', action: 'more', icon: RiMenuLine };

/**
 * The phone tabs of the five roles that joined the shell in story 16.1: their
 * dashboard home, their Tasks page, Search and More (as marketing's). Staff's
 * home is its Tasks page, so its second tab is Training. No counts.
 */
export const ROLE_MOBILE_TABS = {
  finance: [
    { label: 'Dashboard', href: '/finance', icon: RiLineChartLine, exact: true },
    { label: 'Tasks', href: '/finance/tasks', icon: RiTaskLine },
    SEARCH_TAB, MORE_TAB,
  ],
  hr: [
    { label: 'People', href: '/hr', icon: RiContactsBook2Line, exact: true },
    { label: 'Tasks', href: '/hr/tasks', icon: RiTaskLine },
    SEARCH_TAB, MORE_TAB,
  ],
  operations: [
    { label: 'Today', href: '/operations', icon: RiHome5Line, exact: true },
    { label: 'Tasks', href: '/operations/tasks', icon: RiTaskLine },
    SEARCH_TAB, MORE_TAB,
  ],
  staff: [
    { label: 'My tasks', href: '/staff', icon: RiTaskLine, exact: true },
    { label: 'Training', href: '/staff/training', icon: RiGraduationCapLine },
    SEARCH_TAB, MORE_TAB,
  ],
  psychologist: [
    { label: 'Dashboard', href: '/psychologist', icon: RiDashboardLine, exact: true },
    { label: 'Tasks', href: '/psychologist/tasks', icon: RiTaskLine },
    SEARCH_TAB, MORE_TAB,
  ],
};

/** The phone tabs for a role: marketing's and the five portal roles' own, else the admin ones. */
export function mobileTabsFor(role) {
  if (role === 'marketing') return MARKETING_MOBILE_TABS;
  return ROLE_MOBILE_TABS[role] || MOBILE_TABS;
}

/**
 * Where the shell's logo goes for a role: their own dashboard (dashboardFor).
 * Superadmins go to /admin, where /superadmin answers a 308 anyway; anyone
 * else (no role yet) to /admin, as before.
 */
export function homeFor(role) {
  if (role === 'superadmin') return '/admin';
  return dashboardFor(role) || '/admin';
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
  const path = normPath(pathname);
  const pick = (test) => longestOwner(NAV_GROUPS.flatMap((g) => g.items
    .filter((i) => !i.planned && test(i, g))
    .map((i) => ({ ...i, roles: itemRoles(i, g), group: groupLabel(g, role), groupId: g.id }))), path);
  // The role's own items first: an item it only has the title of wins only with a
  // longer href (so a psychologist's /psychologist is "Dashboard", not the
  // superadmin's "Psychologist overview" for the same page).
  const own = pick((i, g) => allowed(itemRoles(i, g), role));
  const titled = pick((i) => allowed(i.titleRoles || [], role));
  const best = titled && (!own || titled.href.length > own.href.length) ? titled : own;
  return best ? { group: best.group, item: best } : null;
}

/** The hidden route (HIDDEN_ROUTES) that owns a path for this role, or null. */
export function matchHiddenRoute(pathname, role) {
  const routes = HIDDEN_ROUTES.filter((r) => allowed(r.roles, role));
  return longestOwner(routes, normPath(pathname));
}
