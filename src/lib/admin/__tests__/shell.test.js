import { areaRoles, shellAccess, isCmsEditorPath, pageTitleFor, PORTAL_TITLES } from '@/lib/admin/shell';
import * as shell from '@/lib/admin/shell';
import { DASHBOARD_BY_ROLE, PORTAL_ROLES, dashboardFor, signInUrl } from '@/lib/staffRoles';

const signedIn = (role, area) => shellAccess({ isLoading: false, isAuthenticated: true, role, area });

/** Every staff role, and some that are not. */
const ROLES = [...Object.keys(DASHBOARD_BY_ROLE), 'client', 'therapist', undefined];
/** Every area the shell serves (each portal that has a layout with the shell). */
const AREAS = ['admin', 'superadmin', 'marketing', 'finance', 'hr', 'operations', 'staff', 'psychologist'];

describe('shellAccess', () => {
  it('reads who may open an area from PORTAL_ROLES, the list src/proxy.js uses (16.1)', () => {
    expect(shell.AREA_ROLES).toBeUndefined();
    for (const area of AREAS) expect(areaRoles(area)).toBe(PORTAL_ROLES[`/${area}`]);
    expect(areaRoles('nowhere')).toBe(PORTAL_ROLES['/admin']);
  });

  // Today's gates, written out: the shells let in exactly these (and no one else).
  const ALLOWED = {
    admin: ['admin', 'superadmin'],
    superadmin: ['superadmin'],
    marketing: ['marketing', 'admin', 'superadmin'],
    finance: ['finance', 'admin', 'superadmin'],
    hr: ['hr', 'admin', 'superadmin'],
    operations: ['operations', 'admin', 'superadmin'],
    staff: ['staff', 'admin', 'superadmin'],
    psychologist: ['psychologist', 'superadmin'],
  };

  it.each(AREAS)('/%s: every role × this area, allowed exactly as PORTAL_ROLES says; the rest go to their own dashboard', (area) => {
    expect([...PORTAL_ROLES[`/${area}`]].sort()).toEqual([...ALLOWED[area]].sort());
    for (const role of ROLES) {
      const got = signedIn(role, area);
      if (ALLOWED[area].includes(role)) {
        expect([role, got]).toEqual([role, { status: 'allow' }]);
      } else {
        const home = dashboardFor(role);
        expect([role, got]).toEqual([role, { status: 'redirect', to: home || '/' }]);
        // Never back to the area that refused them.
        expect(got.to === `/${area}` || got.to.startsWith(`/${area}/`)).toBe(false);
      }
    }
  });

  it('waits while auth loads, whoever it turns out to be', () => {
    for (const area of AREAS) {
      expect(shellAccess({ isLoading: true, isAuthenticated: false, role: undefined, area })).toEqual({ status: 'loading' });
      expect(shellAccess({ isLoading: true, isAuthenticated: true, role: 'client', area })).toEqual({ status: 'loading' });
    }
  });

  it('sends a signed-out visitor to the Log In popup, coming back to the page, for every area', () => {
    for (const area of AREAS) {
      expect(shellAccess({ isLoading: false, isAuthenticated: false, area, pathname: `/${area}/x?y=1` }))
        .toEqual({ status: 'redirect', to: signInUrl(`/${area}/x?y=1`) });
      expect(shellAccess({ isLoading: false, isAuthenticated: false, role: 'superadmin', area }))
        .toEqual({ status: 'redirect', to: signInUrl(`/${area}`) });
    }
    expect(shellAccess({ isLoading: false, isAuthenticated: false, area: 'marketing', pathname: '/marketing/blogs' }))
      .toEqual({ status: 'redirect', to: '/?login=1&next=%2Fmarketing%2Fblogs' });
    expect(shellAccess({ isLoading: false, isAuthenticated: false, area: 'admin' }))
      .toEqual({ status: 'redirect', to: '/?login=1&next=%2Fadmin' });
  });

  it('lets only superadmins into /superadmin; an admin goes to /admin', () => {
    expect(signedIn('superadmin', 'superadmin')).toEqual({ status: 'allow' });
    expect(signedIn('admin', 'superadmin')).toEqual({ status: 'redirect', to: '/admin' });
  });

  it('keeps admins out of /psychologist, as the old layout did (hasRole psychologist)', () => {
    expect(signedIn('admin', 'psychologist')).toEqual({ status: 'redirect', to: '/admin' });
    expect(signedIn('superadmin', 'psychologist')).toEqual({ status: 'allow' });
  });

  it('sends other staff to their own dashboard, and anyone else home', () => {
    expect(signedIn('finance', 'admin')).toEqual({ status: 'redirect', to: '/finance' });
    expect(signedIn('psychologist', 'superadmin')).toEqual({ status: 'redirect', to: '/psychologist' });
    expect(signedIn('hr', 'finance')).toEqual({ status: 'redirect', to: '/hr' });
    expect(signedIn('staff', 'operations')).toEqual({ status: 'redirect', to: '/staff' });
    expect(signedIn('client', 'admin')).toEqual({ status: 'redirect', to: '/' });
    expect(signedIn(undefined, 'admin')).toEqual({ status: 'redirect', to: '/' });
  });

  it('keeps marketing out of /admin and /superadmin: back to /marketing', () => {
    expect(signedIn('marketing', 'admin')).toEqual({ status: 'redirect', to: '/marketing' });
    expect(signedIn('marketing', 'superadmin')).toEqual({ status: 'redirect', to: '/marketing' });
  });

  it('treats an unknown area as /admin', () => {
    expect(signedIn('admin', 'nowhere')).toEqual({ status: 'allow' });
    expect(signedIn('hr', 'nowhere')).toEqual({ status: 'redirect', to: '/hr' });
  });
});

describe('isCmsEditorPath', () => {
  it('matches the two-panel CMS editors', () => {
    [
      '/admin/blogs/create',
      '/admin/blogs/new',
      '/admin/blogs/42/edit',
      '/admin/careers/new',
      '/admin/careers/abc/edit',
      '/admin/events-cms/create',
      '/admin/events-cms/7/edit',
      '/admin/counselling/anxiety/edit',
      '/admin/site-pages/home',
      '/marketing/blogs/new',
      '/marketing/blogs/42/edit',
      '/marketing/events-cms/create',
      '/marketing/events-cms/7/edit',
    ].forEach((p) => expect(isCmsEditorPath(p)).toBe(true));
  });

  it('leaves lists, other pages and empty paths alone', () => {
    [
      '/admin/blogs',
      '/admin/careers',
      '/admin/events-cms',
      '/admin/blogs/new/extra',
      '/admin/site-pages',
      '/admin/bookings/12/edit',
      '/admin',
      '/marketing/blogs',
      '/marketing/assessments/create',
      '',
      null,
      undefined,
    ].forEach((p) => expect(isCmsEditorPath(p)).toBe(false));
  });
});

describe('pageTitleFor', () => {
  it("names the page and its group from the nav", () => {
    expect(pageTitleFor('/admin/bookings/123', 'admin')).toEqual({ title: 'Bookings', group: 'Clients & sessions', href: '/admin/bookings' });
    expect(pageTitleFor('/finance/tds', 'superadmin')).toMatchObject({ title: 'TDS', group: 'Finance' });
  });

  it('titles the kit pages from the hidden routes', () => {
    expect(pageTitleFor('/admin/kit', 'admin')).toEqual({ title: 'BoardUI kit', group: null, href: '/admin/kit' });
    expect(pageTitleFor('/admin/kit/table', 'superadmin')).toEqual({ title: 'Table demo', group: 'BoardUI kit', href: '/admin/kit/table' });
    expect(pageTitleFor('/admin', 'admin')).toMatchObject({ title: 'Home', group: 'Daily work' });
  });

  it("titles a page for roles that can open it but don't see its nav item", () => {
    expect(pageTitleFor('/admin/roles', 'admin')).toEqual({ title: 'Roles & access', group: 'Team', href: '/admin/roles' });
    expect(pageTitleFor('/admin/roles', 'superadmin')).toEqual({ title: 'Roles & access', group: 'Team', href: '/admin/roles' });
    expect(pageTitleFor('/admin/roles', 'therapist')).toEqual({ title: 'Admin', group: null, href: null });
  });

  it('titles every marketing page, for marketing and for admins', () => {
    expect(pageTitleFor('/marketing', 'marketing')).toEqual({ title: 'Highlights', group: 'Analytics', href: '/marketing' });
    expect(pageTitleFor('/marketing', 'admin')).toEqual({ title: 'Highlights', group: 'Marketing', href: '/marketing' });
    expect(pageTitleFor('/marketing/event-registrations', 'marketing')).toMatchObject({ title: 'Event registrations', group: 'Content' });
    expect(pageTitleFor('/marketing/blogs/3/edit', 'marketing')).toMatchObject({ title: 'Blog', group: 'Content' });
    expect(pageTitleFor('/marketing/lead-sources', 'superadmin')).toMatchObject({ title: 'Lead sources', group: 'Marketing' });
    expect(pageTitleFor('/marketing/no-such-page', 'marketing')).toEqual({ title: 'Marketing', group: null, href: null });
  });

  it('falls back for pages outside the nav', () => {
    expect(pageTitleFor('/admin/no-such-page', 'admin')).toEqual({ title: 'Admin', group: null, href: null });
    expect(pageTitleFor('/superadmin/finance', 'admin')).toEqual({ title: 'Admin', group: null, href: null });
  });

  it('titles the portals that joined the shell (16.1): menu items, then the portal\'s name', () => {
    expect(pageTitleFor('/hr/teams', 'hr')).toEqual({ title: 'Teams', group: 'People', href: '/hr/teams' });
    expect(pageTitleFor('/operations', 'operations')).toEqual({ title: 'Today', group: null, href: '/operations' });
    expect(pageTitleFor('/finance/doctors/p1', 'finance')).toMatchObject({ title: 'Doctors', group: null });
    expect(pageTitleFor('/psychologist/blog-review', 'psychologist')).toMatchObject({ title: 'Blog review', group: null });
    expect(pageTitleFor('/hr/teams', 'admin')).toMatchObject({ title: 'Teams', group: 'People' });
    const NAMES = { finance: 'Finance', hr: 'HR', operations: 'Operations', staff: 'Tasks', psychologist: 'Psychologist', marketing: 'Marketing', admin: 'Admin', superadmin: 'Admin' };
    expect(PORTAL_TITLES).toEqual(NAMES);
    for (const [portal, title] of Object.entries(NAMES)) {
      expect(pageTitleFor(`/${portal}/nope`, portal === 'superadmin' ? 'superadmin' : portal)).toEqual({ title, group: null, href: null });
    }
  });
});

describe('the unknown-address catch-all (16.1 req 6)', () => {
  const { UNKNOWN_ADDRESS_PARAM, isUnknownAddress } = require('../shell');
  test('the param is the catch-all folder name of every portal', () => {
    const fs = require('fs');
    const path = require('path');
    const app = path.join(__dirname, '..', '..', '..', 'app');
    for (const dir of ['admin', 'superadmin', 'marketing/(shell)', 'finance', 'hr', 'operations', 'staff', 'psychologist']) {
      expect([dir, fs.existsSync(path.join(app, dir, `[...${UNKNOWN_ADDRESS_PARAM}]`, 'page.js'))]).toEqual([dir, true]);
      expect([dir, fs.existsSync(path.join(app, dir, 'not-found.js'))]).toEqual([dir, true]);
    }
  });
  test('isUnknownAddress reads useParams()', () => {
    expect(isUnknownAddress({ unknownAddress: ['nope'] })).toBe(true);
    expect(isUnknownAddress({ id: '1' })).toBe(false);
    expect(isUnknownAddress(null)).toBe(false);
  });
});
