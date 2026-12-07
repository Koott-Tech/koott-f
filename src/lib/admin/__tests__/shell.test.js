import { AREA_ROLES, shellAccess, isCmsEditorPath, pageTitleFor } from '@/lib/admin/shell';

const signedIn = (role, area) => shellAccess({ isLoading: false, isAuthenticated: true, role, area });

describe('shellAccess', () => {
  it('waits while auth loads, whoever it turns out to be', () => {
    expect(shellAccess({ isLoading: true, isAuthenticated: false, role: undefined, area: 'admin' })).toEqual({ status: 'loading' });
    expect(shellAccess({ isLoading: true, isAuthenticated: true, role: 'client', area: 'superadmin' })).toEqual({ status: 'loading' });
  });

  it('sends a signed-out visitor home, to the sign-in', () => {
    expect(shellAccess({ isLoading: false, isAuthenticated: false, role: undefined, area: 'admin' })).toEqual({ status: 'redirect', to: '/' });
    expect(shellAccess({ isLoading: false, isAuthenticated: false, role: 'superadmin', area: 'superadmin' })).toEqual({ status: 'redirect', to: '/' });
  });

  it('lets admins and superadmins into /admin', () => {
    expect(signedIn('admin', 'admin')).toEqual({ status: 'allow' });
    expect(signedIn('superadmin', 'admin')).toEqual({ status: 'allow' });
  });

  it('lets only superadmins into /superadmin; an admin goes to /admin', () => {
    expect(signedIn('superadmin', 'superadmin')).toEqual({ status: 'allow' });
    expect(signedIn('admin', 'superadmin')).toEqual({ status: 'redirect', to: '/admin' });
  });

  it("sends other staff to their own dashboard, and anyone else home", () => {
    expect(signedIn('finance', 'admin')).toEqual({ status: 'redirect', to: '/finance' });
    expect(signedIn('psychologist', 'superadmin')).toEqual({ status: 'redirect', to: '/psychologist' });
    expect(signedIn('client', 'admin')).toEqual({ status: 'redirect', to: '/' });
    expect(signedIn(undefined, 'admin')).toEqual({ status: 'redirect', to: '/' });
  });

  it('lets marketing, admins and superadmins into /marketing', () => {
    for (const role of ['marketing', 'admin', 'superadmin']) expect(signedIn(role, 'marketing')).toEqual({ status: 'allow' });
    expect(AREA_ROLES.marketing).toEqual(['marketing', 'admin', 'superadmin']);
  });

  it('keeps marketing out of /admin and /superadmin: back to /marketing', () => {
    expect(signedIn('marketing', 'admin')).toEqual({ status: 'redirect', to: '/marketing' });
    expect(signedIn('marketing', 'superadmin')).toEqual({ status: 'redirect', to: '/marketing' });
  });

  it('sends other roles away from /marketing to their own dashboard, or home', () => {
    expect(signedIn('hr', 'marketing')).toEqual({ status: 'redirect', to: '/hr' });
    expect(signedIn('operations', 'marketing')).toEqual({ status: 'redirect', to: '/operations' });
    expect(signedIn('client', 'marketing')).toEqual({ status: 'redirect', to: '/' });
  });

  it('sends a signed-out visitor on /marketing to the sign-in popup, coming back to the page', () => {
    expect(shellAccess({ isLoading: false, isAuthenticated: false, area: 'marketing', pathname: '/marketing/blogs' }))
      .toEqual({ status: 'redirect', to: '/?login=1&next=%2Fmarketing%2Fblogs' });
    expect(shellAccess({ isLoading: false, isAuthenticated: false, area: 'marketing' }))
      .toEqual({ status: 'redirect', to: '/?login=1&next=%2Fmarketing' });
  });

  it('treats an unknown area as /admin', () => {
    expect(signedIn('admin', 'nowhere')).toEqual({ status: 'allow' });
    expect(AREA_ROLES.superadmin).toEqual(['superadmin']);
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
    expect(pageTitleFor('/superadmin/finance/tds', 'superadmin')).toMatchObject({ title: 'TDS', group: 'Finance' });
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
});
