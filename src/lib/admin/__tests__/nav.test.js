import fs from 'fs';
import path from 'path';
import {
  NAV_GROUPS, MOBILE_TABS, MARKETING_MOBILE_TABS, COUNT_KEYS, HIDDEN_ROUTES,
  navFor, flatNavFor, matchNav, matchNavTitle, matchHiddenRoute, mobileTabsFor, homeFor,
} from '../nav';

const allItems = NAV_GROUPS.flatMap((g) => g.items);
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
      expect(item.href).toMatch(/^\/(admin|superadmin|marketing)(\/|$)/);
      expect(item.icon).toBeDefined();
      expect(['function', 'object']).toContain(typeof item.icon);
    }
  });

  test('no icon or href is used twice; no role sees a label twice', () => {
    const unique = (xs) => new Set(xs).size === xs.length;
    expect(unique(allItems.map((i) => i.icon))).toBe(true);
    expect(unique(allItems.map((i) => i.href))).toBe(true);
    // Marketing and admins each have a "Tasks" and an "Event pages", but never both.
    for (const role of ['admin', 'superadmin', 'marketing']) {
      expect([role, unique(flatNavFor(role, { includePlanned: true }).map((i) => i.label))]).toEqual([role, true]);
    }
  });

  test('every built item points at a page that exists; planned ones do not yet', () => {
    for (const item of allItems) {
      if (item.planned) continue;
      expect([item.href, pageExists(item.href)]).toEqual([item.href, true]);
    }
  });

  test('count keys are the ones nav-counts returns', () => {
    for (const item of [...allItems, ...MOBILE_TABS]) {
      if (item.countKey) expect(COUNT_KEYS).toContain(item.countKey);
    }
  });

  test('admin sees no superadmin-only group or item', () => {
    const ids = navFor('admin').map((g) => g.id);
    expect(ids).toEqual(['daily', 'clients', 'therapists', 'growth', 'marketing', 'team', 'content', 'compliance']);
    const hrefs = flatNavFor('admin').map((i) => i.href);
    expect(hrefs.some((h) => h.startsWith('/superadmin'))).toBe(false);
  });

  test('superadmin sees everything that is built, except the marketing-only items', () => {
    const marketingOnly = NAV_GROUPS.flatMap((g) => g.items.filter((i) => (i.roles || g.roles).join() === 'marketing'));
    const built = allItems.filter((i) => !i.planned).length - marketingOnly.filter((i) => !i.planned).length;
    expect(flatNavFor('superadmin')).toHaveLength(built);
    expect(navFor('superadmin').map((g) => g.id)).toContain('finance');
  });

  test('other roles and signed-out users see nothing', () => {
    for (const role of ['hr', 'operations', 'client', undefined, null]) expect(navFor(role)).toEqual([]);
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
    expect(matchNav('/superadmin/finance/tds', 'superadmin').item.label).toBe('TDS');
    expect(matchNav('/superadmin/finance', 'superadmin').item.label).toBe('Finance overview');
    expect(matchNav('/superadmin/finance', 'admin')).toBeNull();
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
    expect(matchNavTitle('/superadmin/finance', 'admin')).toBeNull();
    expect(matchNavTitle('/admin/inbox', 'admin')).toBeNull();
  });
});

describe('marketing nav (S7.1)', () => {
  const MARKETING_HREFS = [
    '/marketing', '/marketing/traffic', '/marketing/lead-sources',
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

  test('the analytics sections not built yet stay planned (S7.2 wave 3); Highlights and Traffic are built', () => {
    const planned = flatNavFor('marketing', { includePlanned: true }).filter((i) => i.planned).map((i) => i.href);
    expect(planned).toEqual([
      '/marketing/real-time', '/marketing/live', '/marketing/reports', '/marketing/bookings', '/marketing/pages',
    ]);
  });

  test('the old dashboard for the unbuilt sections has a title but no nav item', () => {
    for (const role of ['marketing', 'admin', 'superadmin']) {
      expect(matchHiddenRoute('/marketing/sections', role)).toMatchObject({ label: 'Reports & more' });
      expect(flatNavFor(role).some((i) => i.href === '/marketing/sections')).toBe(false);
    }
    expect(matchHiddenRoute('/marketing/sections', 'hr')).toBeNull();
  });

  test('admins and superadmins get the analytics items as a "Marketing" group, nothing they already have', () => {
    for (const role of ['admin', 'superadmin']) {
      const group = navFor(role).find((g) => g.id === 'marketing');
      expect(group.label).toBe('Marketing');
      expect(group.items.map((i) => i.href)).toEqual(['/marketing', '/marketing/traffic']);
      expect(navFor(role, { includePlanned: true }).find((g) => g.id === 'marketing').items).toHaveLength(7);
      const hrefs = flatNavFor(role).map((i) => i.href);
      expect(hrefs.filter((h) => h.startsWith('/marketing'))).toEqual(['/marketing', '/marketing/traffic']);
    }
  });

  test('active item and title on every marketing page', () => {
    for (const href of MARKETING_HREFS) {
      expect([href, matchNav(href, 'marketing')?.item.href]).toEqual([href, href]);
    }
    expect(matchNav('/marketing/', 'marketing').item.label).toBe('Highlights');
    expect(matchNav('/marketing/blogs/12/edit', 'marketing')).toMatchObject({ group: 'Content', item: { label: 'Blog' } });
    expect(matchNav('/marketing/events-cms/create', 'marketing').item.label).toBe('Event pages');
    expect(matchNav('/marketing/assessments/edit/3', 'marketing').item.label).toBe('Assessments');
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
  });
});
