import fs from 'fs';
import path from 'path';
import { RiParentLine, RiQuestionnaireLine } from '@remixicon/react';
import {
  NAV_GROUPS, MOBILE_TABS, MARKETING_MOBILE_TABS, ROLE_MOBILE_TABS, COUNT_KEYS, HIDDEN_ROUTES,
  navFor, flatNavFor, matchNav, matchNavTitle, matchHiddenRoute, mobileTabsFor, homeFor,
} from '../nav';
import { DASHBOARD_BY_ROLE, PORTAL_ROLES } from '@/lib/staffRoles';

/** Every staff role (one per dashboard). */
const ROLES = Object.keys(DASHBOARD_BY_ROLE);

const allItems = NAV_GROUPS.flatMap((g) => g.items);
/**
 * The hrefs that sit in two groups (each seen by different roles): marketing's
 * two (S7.3), and since 16.1 (K1) the superadmin's Finance and Psychologist
 * items, which open the finance and psychologist roles' own pages.
 */
const SHARED_HREFS = [
  '/finance', '/finance/assets', '/finance/balance-sheet', '/finance/doctors', '/finance/expenses', '/finance/groups',
  '/finance/income', '/finance/payouts', '/finance/profit-loss', '/finance/sessions', '/finance/targets', '/finance/tds',
  '/marketing/blog-calendar', '/marketing/event-results',
  '/psychologist', '/psychologist/sessions', '/psychologist/settings',
];
const appDir = path.join(__dirname, '../../../app');

/** A page for an href, also inside route groups such as app/marketing/(shell)/. */
function pageExists(href, dir = appDir, parts = href.split('/').filter(Boolean)) {
  if (parts.length === 0) {
    if (fs.existsSync(path.join(dir, 'page.js'))) return true;
  }
  if (!fs.existsSync(dir)) return false;
  const groups = fs.readdirSync(dir).filter((d) => /^\(.+\)$/.test(d));
  if (groups.some((g) => pageExists(href, path.join(dir, g), parts))) return true;
  if (parts.length === 0) return false;
  return pageExists(href, path.join(dir, parts[0]), parts.slice(1));
}

describe('admin nav config', () => {
  test('every item has a label, an href and a real icon component', () => {
    for (const item of allItems) {
      expect(item.label).toBeTruthy();
      expect(item.href).toMatch(/^\/(admin|superadmin|marketing|finance|hr|operations|staff|psychologist)(\/|$)/);
      expect(item.icon).toBeDefined();
      expect(['function', 'object']).toContain(typeof item.icon);
    }
  });

  test('no role sees an icon, href or label twice in its menu (16.1: the rule is per role)', () => {
    const unique = (xs) => new Set(xs).size === xs.length;
    // Marketing and admins each have a "Tasks" and an "Event pages", but never both.
    for (const role of ROLES) {
      const items = flatNavFor(role, { includePlanned: true });
      expect([role, items.length > 0]).toEqual([role, true]);
      for (const field of ['icon', 'href', 'label']) {
        expect([role, field, unique(items.map((i) => i[field]))]).toEqual([role, field, true]);
      }
    }
  });

  test('an href in two groups has the same icon in both, and no role sees both', () => {
    // Blog calendar and Event results sit in two groups (S7.3): marketing's
    // Content and admins' Marketing (same label too). Labels may differ by role.
    const byHref = new Map();
    NAV_GROUPS.forEach((g) => g.items.forEach((i) => byHref.set(i.href, [...(byHref.get(i.href) || []), { ...i, roles: i.roles || g.roles }])));
    const shared = [...byHref].filter(([, items]) => items.length > 1);
    expect(shared.map(([href]) => href).sort()).toEqual(SHARED_HREFS);
    for (const [href, [a, b, ...rest]] of shared) {
      expect([href, rest]).toEqual([href, []]);
      expect([href, a.icon]).toEqual([href, b.icon]);
      expect([href, a.roles.filter((r) => b.roles.includes(r))]).toEqual([href, []]);
    }
  });

  test('every built item points at a page that exists; planned ones do not yet', () => {
    for (const item of allItems) {
      if (item.planned) continue;
      expect([item.href, pageExists(item.href)]).toEqual([item.href, true]);
    }
  });

  test('count keys are the ones nav-counts returns', () => {
    for (const item of [...allItems, ...MOBILE_TABS, ...Object.values(ROLE_MOBILE_TABS).flat()]) {
      if (item.countKey) expect(COUNT_KEYS).toContain(item.countKey);
    }
  });

  test('admin sees no superadmin-only group or item', () => {
    const ids = navFor('admin').map((g) => g.id);
    expect(ids).toEqual(['daily', 'clients', 'therapists', 'growth', 'marketing', 'team', 'content', 'compliance']);
    const hrefs = flatNavFor('admin').map((i) => i.href);
    expect(hrefs.some((h) => h.startsWith('/superadmin'))).toBe(false);
  });

  test('Plans (story 8.1) sits in the group that holds Coupons, for admins and superadmins only', () => {
    for (const role of ['admin', 'superadmin']) {
      const growth = navFor(role).find((g) => g.id === 'growth');
      expect([role, growth.items.map((i) => i.label)]).toEqual([role, ['Leads', 'Lead sources', 'Coupons', 'Plans', 'Events']]);
      expect(growth.items.find((i) => i.label === 'Plans').href).toBe('/admin/plans');
      expect(matchNav('/admin/plans', role)).toMatchObject({ group: 'Growth', item: { label: 'Plans' } });
    }
    for (const role of ROLES.filter((r) => !['admin', 'superadmin'].includes(r))) {
      expect([role, flatNavFor(role, { includePlanned: true }).some((i) => i.href === '/admin/plans')]).toEqual([role, false]);
    }
  });

  test('superadmin sees everything that is built, except the other roles\' own items', () => {
    const others = NAV_GROUPS.flatMap((g) => g.items.filter((i) => !(i.roles || g.roles).includes('superadmin')));
    const built = allItems.filter((i) => !i.planned).length - others.filter((i) => !i.planned).length;
    expect(flatNavFor('superadmin')).toHaveLength(built);
    expect(navFor('superadmin').map((g) => g.id)).toContain('finance');
  });

  test('clients, therapists by another name and signed-out users see nothing', () => {
    for (const role of ['client', 'therapist', '', undefined, null]) expect(navFor(role)).toEqual([]);
  });

  test('planned pages stay out unless asked for', () => {
    expect(flatNavFor('admin').find((i) => i.label === 'Inbox')).toBeUndefined();
    expect(flatNavFor('admin', { includePlanned: true }).find((i) => i.label === 'Inbox')).toBeDefined();
  });

  test('matchNav picks the longest owning href', () => {
    expect(matchNav('/admin', 'admin').item.label).toBe('Home');
    expect(matchNav('/admin/', 'admin').item.label).toBe('Home');
    expect(matchNav('/admin/bookings/abc', 'admin')).toMatchObject({ group: 'Clients & sessions', item: { label: 'Bookings' } });
    expect(matchNav('/admin/therapist-groups', 'admin').item.label).toBe('Groups');
    expect(matchNav('/finance/tds', 'superadmin').item.label).toBe('TDS');
    expect(matchNav('/finance', 'superadmin').item.label).toBe('Finance overview');
    expect(matchNav('/finance', 'admin')).toBeNull();
    // The superadmin's overviews own their own path only (16.1, K1).
    expect(matchNav('/finance/receipts', 'superadmin')).toBeNull();
    expect(matchNav('/psychologist/tasks', 'superadmin')).toBeNull();
    expect(matchNav('/finance/doctors/p1', 'superadmin').item.label).toBe('Therapist earnings');
    expect(matchNav('/staff', 'admin')).toBeNull();
  });

  test('Home owns /admin only, so pages outside the nav have no active item', () => {
    expect(matchNav('/admin/kit', 'admin')).toBeNull();
    expect(matchNav('/admin/kit/table', 'superadmin')).toBeNull();
    expect(matchNav('/admin/no-such-page', 'admin')).toBeNull();
    // Today became Home (S3.3); its old URL only redirects.
    expect(matchNav('/admin/today', 'admin')).toBeNull();
    expect(flatNavFor('admin').filter((i) => i.label === 'Home' || i.label === 'Today').map((i) => i.href)).toEqual(['/admin']);
  });

  test('hidden routes stay out of the sidebar and match by longest href', () => {
    const hrefs = flatNavFor('superadmin', { includePlanned: true }).map((i) => i.href);
    for (const r of HIDDEN_ROUTES) expect(hrefs).not.toContain(r.href);
    expect(matchHiddenRoute('/admin/kit', 'admin').label).toBe('BoardUI kit');
    expect(matchHiddenRoute('/admin/kit/table/', 'superadmin').label).toBe('Table demo');
    expect(matchHiddenRoute('/admin/kit/table', 'therapist')).toBeNull();
    expect(matchHiddenRoute('/admin/bookings', 'admin')).toBeNull();
  });
});

describe('matchNavTitle', () => {
  it('matches Roles & access for admins without adding it to their nav', () => {
    expect(matchNav('/admin/roles', 'admin')).toBeNull();
    expect(flatNavFor('admin').map((i) => i.href)).not.toContain('/admin/roles');
    expect(matchNavTitle('/admin/roles', 'admin').item.label).toBe('Roles & access');
    expect(matchNavTitle('/admin/roles', 'superadmin').group).toBe('Team');
    // Admins may open /finance (PORTAL_ROLES): the finance role's title, no item.
    expect(matchNavTitle('/finance', 'admin')).toMatchObject({ group: null, item: { label: 'Dashboard' } });
    expect(matchNavTitle('/superadmin/finance', 'admin')).toBeNull();
    expect(matchNavTitle('/admin/inbox', 'admin')).toBeNull();
  });
});

describe('marketing nav (S7.1)', () => {
  const ANALYTICS_HREFS = [
    '/marketing', '/marketing/real-time', '/marketing/live', '/marketing/traffic',
    '/marketing/reports', '/marketing/bookings', '/marketing/pages',
  ];
  const MARKETING_HREFS = [
    ...ANALYTICS_HREFS, '/marketing/lead-sources',
    '/marketing/blogs', '/marketing/blog-calendar', '/marketing/events-cms',
    '/marketing/event-registrations', '/marketing/event-results', '/marketing/assessments',
    '/marketing/tasks',
  ];

  test('marketing sees only its Analytics, Content and Work groups, without planned pages', () => {
    expect(navFor('marketing').map((g) => [g.id, g.label])).toEqual([
      ['marketing', 'Analytics'], ['marketing-content', 'Content'], ['marketing-work', 'Work'],
    ]);
    expect(flatNavFor('marketing').map((i) => i.href)).toEqual(MARKETING_HREFS);
    expect(flatNavFor('marketing').some((i) => /^\/(admin|superadmin)/.test(i.href))).toBe(false);
  });

  test('every analytics section is built and in the nav (S7.2); the old /marketing/sections is gone', () => {
    const planned = flatNavFor('marketing', { includePlanned: true }).filter((i) => i.planned);
    expect(planned).toEqual([]);
    for (const role of ['marketing', 'admin', 'superadmin']) {
      expect(matchHiddenRoute('/marketing/sections', role)).toBeNull();
      expect(flatNavFor(role).some((i) => i.href === '/marketing/sections')).toBe(false);
    }
  });

  test('admins and superadmins get the analytics items, Blog calendar and Event results as a "Marketing" group, nothing they already have', () => {
    const ADMIN_MARKETING = [...ANALYTICS_HREFS, '/marketing/blog-calendar', '/marketing/event-results'];
    for (const role of ['admin', 'superadmin']) {
      const group = navFor(role).find((g) => g.id === 'marketing');
      expect(group.label).toBe('Marketing');
      expect(group.items.map((i) => i.href)).toEqual(ADMIN_MARKETING);
      // Lead sources is marketing-only (admins have /admin/lead-sources).
      expect(navFor(role, { includePlanned: true }).find((g) => g.id === 'marketing').items).toHaveLength(9);
      const hrefs = flatNavFor(role).map((i) => i.href);
      expect(hrefs.filter((h) => h.startsWith('/marketing'))).toEqual(ADMIN_MARKETING);
      expect(matchNav('/marketing/blog-calendar', role)).toMatchObject({ group: 'Marketing', item: { label: 'Blog calendar' } });
      expect(matchNav('/marketing/event-results', role)).toMatchObject({ group: 'Marketing', item: { label: 'Event results' } });
    }
    // The marketing role still has them under Content, once.
    expect(matchNav('/marketing/blog-calendar', 'marketing')).toMatchObject({ group: 'Content', item: { label: 'Blog calendar' } });
    expect(flatNavFor('marketing').filter((i) => i.href === '/marketing/event-results')).toHaveLength(1);
  });

  test('Assessment pages and Better Parenting: superadmin items at /admin, titles for admins too (S7.3, 9.2)', () => {
    const content = (role) => navFor(role).find((g) => g.id === 'content').items;
    const superItems = content('superadmin').filter((i) => ['Assessment pages', 'Better Parenting'].includes(i.label));
    expect(superItems.map(({ label, href, icon }) => ({ label, href, icon }))).toEqual([
      { label: 'Assessment pages', href: '/admin/assessments', icon: RiQuestionnaireLine },
      { label: 'Better Parenting', href: '/admin/better-parenting', icon: RiParentLine },
    ]);
    expect(superItems.every((i) => i.roles.join() === 'superadmin')).toBe(true);
    // No admin sees a new menu item.
    expect(content('admin').map((i) => i.label)).toEqual(['Blogs', 'Careers', 'Event pages']);
    expect(matchNavTitle('/admin/assessments', 'admin')).toMatchObject({ group: 'Content', item: { label: 'Assessment pages' } });
    expect(matchNavTitle('/admin/assessments/edit/3', 'superadmin').item.label).toBe('Assessment pages');
    expect(matchNavTitle('/admin/better-parenting/create', 'admin').item.label).toBe('Better Parenting');
    expect(matchNav('/admin/better-parenting', 'superadmin')).toMatchObject({ group: 'Content', item: { label: 'Better Parenting' } });
    // The /superadmin copies are 308s (next.config.mjs); no hidden route is left for them.
    expect(HIDDEN_ROUTES.map((r) => r.href)).not.toEqual(expect.arrayContaining(['/admin/assessments']));
    expect(HIDDEN_ROUTES.map((r) => r.href)).not.toEqual(expect.arrayContaining(['/admin/better-parenting']));
    expect(flatNavFor('superadmin').some((i) => /^\/superadmin\/(assessments|better-parenting)/.test(i.href))).toBe(false);
    expect(matchNavTitle('/marketing/assessments', 'admin').item.label).toBe('Assessments');
  });

  test('active item and title on every marketing page', () => {
    for (const href of MARKETING_HREFS) {
      expect([href, matchNav(href, 'marketing')?.item.href]).toEqual([href, href]);
    }
    expect(matchNav('/marketing/', 'marketing').item.label).toBe('Highlights');
    expect(matchNav('/marketing/blogs/12/edit', 'marketing')).toMatchObject({ group: 'Content', item: { label: 'Blog' } });
    expect(matchNav('/marketing/events-cms/create', 'marketing').item.label).toBe('Event pages');
    expect(matchNav('/marketing/assessments/edit/3', 'marketing').item.label).toBe('Assessments');
    expect(matchNav('/marketing/reports/booking-funnel', 'marketing').item.label).toBe('Reports');
    // Highlights is exact: an unknown /marketing page has no active item.
    expect(matchNav('/marketing/nope', 'marketing')).toBeNull();
    expect(matchNavTitle('/marketing/tasks', 'marketing')).toMatchObject({ group: 'Work', item: { label: 'Tasks' } });
  });

  test('admins opening a marketing-only URL get its title but no active item', () => {
    expect(matchNav('/marketing', 'admin')).toMatchObject({ group: 'Marketing', item: { label: 'Highlights' } });
    expect(matchNav('/marketing/lead-sources', 'admin')).toBeNull();
    expect(matchNavTitle('/marketing/lead-sources', 'admin')).toMatchObject({ group: 'Marketing', item: { label: 'Lead sources' } });
    expect(matchNavTitle('/marketing/blog-calendar', 'superadmin').item.label).toBe('Blog calendar');
    expect(matchNavTitle('/marketing/tasks', 'admin').item.label).toBe('Tasks');
    expect(matchNavTitle('/marketing/tasks', 'hr')).toBeNull();
  });

  test('marketing has its own phone tabs: at most 4 plus More, all pages it can see', () => {
    expect(mobileTabsFor('marketing')).toBe(MARKETING_MOBILE_TABS);
    expect(mobileTabsFor('admin')).toBe(MOBILE_TABS);
    expect(MARKETING_MOBILE_TABS.length).toBeLessThanOrEqual(5);
    expect(MARKETING_MOBILE_TABS.at(-1).action).toBe('more');
    const visible = flatNavFor('marketing').map((i) => i.href);
    for (const tab of MARKETING_MOBILE_TABS) {
      if (tab.href) expect(visible).toContain(tab.href);
      expect(tab.countKey).toBeUndefined();
    }
  });

  test('homeFor sends the logo to the role\'s own dashboard', () => {
    expect(homeFor('marketing')).toBe('/marketing');
    expect(homeFor('admin')).toBe('/admin');
    expect(homeFor('superadmin')).toBe('/admin');
    for (const role of ['finance', 'hr', 'operations', 'staff', 'psychologist']) expect(homeFor(role)).toBe(`/${role}`);
    expect(homeFor(undefined)).toBe('/admin');
  });
});

// Story 9.3 (R9; OQ-6, 2026-12-09; PG-14): the superadmin menu keeps its seven
// psychologist items, the four the psychologist's own menu leaves out
// (Availability, Messages, Notifications, My assessments) included. 16.1 may
// move the addresses to /psychologist/* (K1) but must not drop or add one.
// The psychologist's own menu is pinned in src/app/psychologist/__tests__/.
describe('superadmin Psychologist group (9.3)', () => {
  const PSYCHOLOGIST_ITEMS = [
    ['Psychologist overview', '/psychologist'],
    ['My sessions', '/psychologist/sessions'],
    ['My assessments', '/psychologist/assessments'],
    ['Availability', '/psychologist/availability'],
    ['Messages', '/psychologist/messages'],
    ['Notifications', '/psychologist/notifications'],
    ['Settings', '/psychologist/settings'],
  ];
  const group = () => navFor('superadmin').find((g) => g.id === 'psychologist');

  test('lists the seven items, in this order, and nothing else', () => {
    expect(group().label).toBe('Psychologist');
    expect(group().items.map((i) => i.label)).toEqual(PSYCHOLOGIST_ITEMS.map(([label]) => label));
    // Superadmins only.
    for (const role of ['admin', 'marketing', 'psychologist', 'hr']) {
      expect(navFor(role).find((g) => g.id === 'psychologist')).toBeUndefined();
    }
  });

  test('each item opens the matching psychologist page', () => {
    for (const [i, item] of group().items.entries()) {
      const [label, psychologistPath] = PSYCHOLOGIST_ITEMS[i];
      // Today /superadmin/psychologist/*; after 16.1 the /psychologist/* page itself.
      expect([label, item.href.replace(/^\/superadmin(?=\/psychologist)/, '')]).toEqual([label, psychologistPath]);
      expect([label, pageExists(item.href)]).toEqual([label, true]);
      expect([label, pageExists(psychologistPath)]).toEqual([label, true]);
      if (item.href !== psychologistPath) {
        const wrapper = fs.readFileSync(path.join(appDir, item.href, 'page.js'), 'utf8');
        expect([label, wrapper.includes(`from '@/app${psychologistPath}/page'`)]).toEqual([label, true]);
      }
    }
  });
});

// Story 16.1 (R16, PG-07): the five portals that joined the shell keep the
// menus their old layouts drew: the same labels, order, groups and group
// names (none where the old menu had none). Admins and superadmins keep their
// own menu there and get the page's title (titleRoles).
describe('each portal role\'s own menu (16.1)', () => {
  const MENUS = {
    finance: [
      [null, [
        ['Dashboard', '/finance'], ['Targets & Forecast', '/finance/targets'], ['Sessions', '/finance/sessions'],
        ['Doctors', '/finance/doctors'], ['Groups', '/finance/groups'], ['Users', '/finance/users'],
        ['Expenses', '/finance/expenses'], ['Profit & Loss', '/finance/profit-loss'], ['Balance Sheet', '/finance/balance-sheet'],
        ['Fixed Assets', '/finance/assets'], ['TDS', '/finance/tds'], ['Income', '/finance/income'],
        ['Payouts', '/finance/payouts'], ['Receipts', '/finance/receipts'], ['Salaries', '/finance/salaries'],
        ['Tasks', '/finance/tasks'],
      ]],
    ],
    hr: [
      ['People', [['People', '/hr'], ['Teams', '/hr/teams'], ['Documents', '/hr/documents']]],
      ['Therapists', [
        ['Onboarding progress', '/hr/onboarding'], ['Therapists', '/hr/therapists'], ['Price suggestions', '/hr/price-suggestions'], ['Profile changes', '/hr/profile-changes'], ['Concerns', '/hr/concerns'], ['Therapist groups', '/hr/therapist-groups'],
        ['Calendar sync', '/hr/calendar'], ['Training', '/hr/training'],
      ]],
      ['Hiring', [['Job postings', '/hr/careers'], ['Applications', '/hr/applications']]],
      ['Work', [['Tasks', '/hr/tasks']]],
    ],
    operations: [
      [null, [['Today', '/operations']]],
      ['Leads', [['Leads', '/operations/leads']]],
      ['Clients & sessions', [
        ['Clients', '/operations/clients'], ['Client timeline', '/operations/timeline'],
        ['Bookings & sessions', '/operations/bookings'], ['Rescheduling', '/operations/rescheduling'],
      ]],
      ['Work', [['Tasks', '/operations/tasks']]],
    ],
    staff: [
      [null, [['My tasks', '/staff'], ['Training', '/staff/training'], ['My documents', '/staff/documents']]],
    ],
    // The same six src/app/psychologist/__tests__/psychologistMenu.test.jsx pins (9.3).
    psychologist: [
      [null, [
        ['Dashboard', '/psychologist'], ['Sessions', '/psychologist/sessions'], ['Tasks', '/psychologist/tasks'],
        ['My profile', '/psychologist/profile'], ['Training', '/psychologist/training'], ['Settings', '/psychologist/settings'],
      ]],
    ],
  };
  const menuOf = (role) => navFor(role).map((g) => [g.label, g.items.map((i) => [i.label, i.href])]);

  test.each(Object.keys(MENUS))('%s: the old layout\'s menu, labels, order, groups and hrefs', (role) => {
    expect(menuOf(role)).toEqual(MENUS[role]);
    // The dashboard's home owns its own path only (the old menus matched it exactly).
    const home = flatNavFor(role)[0];
    expect([home.href, home.exact]).toEqual([`/${role}`, true]);
    expect(matchNav(`/${role}/nope`, role)).toBeNull();
    expect(matchNav(`/${role}`, role).item.label).toBe(home.label);
  });

  test('every item of these menus points at a page of the role\'s own portal', () => {
    for (const role of Object.keys(MENUS)) {
      for (const item of flatNavFor(role)) {
        expect([role, item.href.split('/')[1]]).toEqual([role, role]);
        expect([item.href, pageExists(item.href)]).toEqual([item.href, true]);
        expect([item.href, PORTAL_ROLES[`/${role}`].includes(role)]).toEqual([item.href, true]);
      }
    }
  });

  test('no role sees another role\'s menu', () => {
    for (const role of Object.keys(MENUS)) {
      const ids = NAV_GROUPS.filter((g) => g.roles.join() === role).map((g) => g.id);
      expect(ids.length).toBeGreaterThan(0);
      for (const other of [...ROLES, 'client', undefined]) {
        const seen = navFor(other).map((g) => g.id);
        if (other === role) expect(seen).toEqual(ids);
        else expect([other, seen.filter((id) => ids.includes(id))]).toEqual([other, []]);
      }
    }
    // And they see nothing of the admin, superadmin or marketing menus.
    for (const role of Object.keys(MENUS)) {
      expect(flatNavFor(role).every((i) => i.href === `/${role}` || i.href.startsWith(`/${role}/`))).toBe(true);
    }
  });

  test('admins and superadmins keep their own menu in these portals, with the page\'s title', () => {
    for (const role of ['admin', 'superadmin']) {
      expect(matchNavTitle('/hr/teams', role)).toMatchObject({ group: 'People', item: { label: 'Teams' } });
      expect(matchNavTitle('/operations', role).item.label).toBe('Today');
      expect(matchNavTitle('/operations/timeline', role)).toMatchObject({ group: 'Clients & sessions', item: { label: 'Client timeline' } });
      expect(matchNavTitle('/staff/documents', role).item.label).toBe('My documents');
      expect(matchNavTitle('/finance/receipts', role).item.label).toBe('Receipts');
      expect(matchNav('/hr/teams', role)).toBeNull();
    }
    // Admins may not open /psychologist (PORTAL_ROLES), so they get no title there.
    expect(matchNavTitle('/psychologist/tasks', 'admin')).toBeNull();
    expect(matchNavTitle('/psychologist/tasks', 'superadmin').item.label).toBe('Tasks');
    // A role gets no title from another role's portal.
    expect(matchNavTitle('/finance/receipts', 'hr')).toBeNull();
    expect(matchNavTitle('/hr/teams', 'operations')).toBeNull();
  });

  test('phone tabs: the dashboard home, its Tasks page (Training for staff), Search and More; no counts', () => {
    const TABS = {
      finance: ['Dashboard', 'Tasks'], hr: ['People', 'Tasks'], operations: ['Today', 'Tasks'],
      staff: ['My tasks', 'Training'], psychologist: ['Dashboard', 'Tasks'],
    };
    for (const [role, first] of Object.entries(TABS)) {
      const tabs = mobileTabsFor(role);
      expect(tabs).toBe(ROLE_MOBILE_TABS[role]);
      expect([role, tabs.map((t) => t.label)]).toEqual([role, [...first, 'Search', 'More']]);
      expect(tabs.map((t) => t.action).slice(2)).toEqual(['search', 'more']);
      expect(tabs[0]).toMatchObject({ href: `/${role}`, exact: true });
      const visible = flatNavFor(role);
      for (const tab of tabs.filter((t) => t.href)) {
        const item = visible.find((i) => i.href === tab.href);
        expect([role, tab.label, item?.label, tab.icon === item?.icon]).toEqual([role, tab.label, tab.label, true]);
        expect(tab.countKey).toBeUndefined();
      }
    }
    expect(mobileTabsFor('superadmin')).toBe(MOBILE_TABS);
    expect(mobileTabsFor(undefined)).toBe(MOBILE_TABS);
  });

  test('Blog review (opened from a task) has a title for psychologists and superadmins only', () => {
    expect(matchHiddenRoute('/psychologist/blog-review', 'psychologist').label).toBe('Blog review');
    expect(matchHiddenRoute('/psychologist/blog-review', 'superadmin').label).toBe('Blog review');
    expect(matchHiddenRoute('/psychologist/blog-review', 'admin')).toBeNull();
  });
});

// Story 16.1 (K1): the superadmin's Finance and Psychologist items are the
// portals' own pages; /superadmin/finance/* and /superadmin/psychologist/* are
// 308s (next.config.mjs). Labels, order and icons unchanged; no item added.
describe('the superadmin Finance and Psychologist items open the portals (16.1, K1)', () => {
  test('Finance: the same twelve labels, in order, at /finance/*', () => {
    const group = navFor('superadmin').find((g) => g.id === 'finance');
    expect(group.items.map((i) => [i.label, i.href])).toEqual([
      ['Finance overview', '/finance'], ['Targets & forecast', '/finance/targets'], ['Session revenue', '/finance/sessions'],
      ['Payouts', '/finance/payouts'], ['Therapist earnings', '/finance/doctors'], ['Group earnings', '/finance/groups'],
      ['Expenses', '/finance/expenses'], ['Income', '/finance/income'], ['Profit & loss', '/finance/profit-loss'],
      ['Balance sheet', '/finance/balance-sheet'], ['Fixed assets', '/finance/assets'], ['TDS', '/finance/tds'],
    ]);
    // Receipts, Users and Salaries stay out of the superadmin's menu (held).
    const hrefs = flatNavFor('superadmin').map((i) => i.href);
    for (const h of ['/finance/receipts', '/finance/users', '/finance/salaries', '/finance/tasks']) expect(hrefs).not.toContain(h);
    expect(hrefs.some((h) => h.startsWith('/superadmin'))).toBe(false);
  });

  test('superadmins get a title on the portal pages outside their menu; psychologists on the four by address', () => {
    expect(matchNavTitle('/finance/receipts', 'superadmin')).toMatchObject({ group: null, item: { label: 'Receipts' } });
    expect(matchNavTitle('/finance/targets', 'superadmin')).toMatchObject({ group: 'Finance', item: { label: 'Targets & forecast' } });
    expect(matchNavTitle('/finance/targets', 'finance')).toMatchObject({ group: null, item: { label: 'Targets & Forecast' } });
    expect(matchNavTitle('/psychologist', 'psychologist').item.label).toBe('Dashboard');
    expect(matchNavTitle('/psychologist/sessions/3', 'psychologist').item.label).toBe('Sessions');
    expect(matchNavTitle('/psychologist/messages', 'psychologist')).toMatchObject({ group: 'Psychologist', item: { label: 'Messages' } });
    expect(matchNavTitle('/psychologist/assessments', 'psychologist').item.label).toBe('My assessments');
    expect(matchNav('/psychologist/messages', 'psychologist')).toBeNull();
    expect(matchNavTitle('/psychologist', 'superadmin').item.label).toBe('Psychologist overview');
  });
});
