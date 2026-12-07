import fs from 'fs';
import path from 'path';
import { NAV_GROUPS, MOBILE_TABS, COUNT_KEYS, HIDDEN_ROUTES, navFor, flatNavFor, matchNav, matchNavTitle, matchHiddenRoute } from '../nav';

const allItems = NAV_GROUPS.flatMap((g) => g.items);
const appDir = path.join(__dirname, '../../../app');
const pageExists = (href) => fs.existsSync(path.join(appDir, href, 'page.js'));

describe('admin nav config', () => {
  test('every item has a label, an href and a real icon component', () => {
    for (const item of allItems) {
      expect(item.label).toBeTruthy();
      expect(item.href).toMatch(/^\/(admin|superadmin)(\/|$)/);
      expect(item.icon).toBeDefined();
      expect(['function', 'object']).toContain(typeof item.icon);
    }
  });

  test('no icon, href or label is used twice', () => {
    const unique = (xs) => new Set(xs).size === xs.length;
    expect(unique(allItems.map((i) => i.icon))).toBe(true);
    expect(unique(allItems.map((i) => i.href))).toBe(true);
    expect(unique(allItems.map((i) => i.label))).toBe(true);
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
    expect(ids).toEqual(['daily', 'clients', 'therapists', 'growth', 'team', 'content', 'compliance']);
    const hrefs = flatNavFor('admin').map((i) => i.href);
    expect(hrefs.some((h) => h.startsWith('/superadmin'))).toBe(false);
  });

  test('superadmin sees everything that is built', () => {
    const built = allItems.filter((i) => !i.planned).length;
    expect(flatNavFor('superadmin')).toHaveLength(built);
    expect(navFor('superadmin').map((g) => g.id)).toContain('finance');
  });

  test('other roles and signed-out users see nothing', () => {
    for (const role of ['hr', 'marketing', 'client', undefined, null]) expect(navFor(role)).toEqual([]);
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
