/**
 * D1.4 (MO1): which move a change of page is, for app/template.js's
 * <ViewTransition> and the CSS in app/motion.css.
 */
import { bookingDepth, isStaffPath, pageNavDirection } from '../pageTransition';

describe('bookingDepth', () => {
  it('puts the listings, a profile and booking in order', () => {
    expect(bookingDepth('/')).toBe(0);
    expect(bookingDepth('/book-malayali-psychologists')).toBe(0);
    expect(bookingDepth('/service-page/anu-k')).toBe(1);
    expect(bookingDepth('/book/anu-k')).toBe(2);
  });

  it('leaves every other page out', () => {
    expect(bookingDepth('/blog')).toBeNull();
    expect(bookingDepth('/profile')).toBeNull();
    expect(bookingDepth('/booking')).toBeNull(); // not /book/…
    expect(bookingDepth('/service-page')).toBeNull();
    expect(bookingDepth('')).toBeNull();
    expect(bookingDepth(undefined)).toBeNull();
  });
});

describe('pageNavDirection', () => {
  it('goes forward from the listing to a profile to booking', () => {
    expect(pageNavDirection('/', '/service-page/anu-k')).toBe('forward');
    expect(pageNavDirection('/book-malayali-psychologists', '/service-page/anu-k')).toBe('forward');
    expect(pageNavDirection('/service-page/anu-k', '/book/anu-k')).toBe('forward');
    expect(pageNavDirection('/', '/book/anu-k')).toBe('forward');
  });

  it('goes back the other way', () => {
    expect(pageNavDirection('/book/anu-k', '/service-page/anu-k')).toBe('back');
    expect(pageNavDirection('/service-page/anu-k', '/')).toBe('back');
    expect(pageNavDirection('/service-page/anu-k', '/book-malayali-psychologists')).toBe('back');
  });

  it('fades between pages at the same depth or off the booking path', () => {
    expect(pageNavDirection('/service-page/anu-k', '/service-page/watson')).toBe('fade');
    expect(pageNavDirection('/', '/book-malayali-psychologists')).toBe('fade');
    expect(pageNavDirection('/', '/blog')).toBe('fade');
    expect(pageNavDirection('/blog', '/service-page/anu-k')).toBe('fade');
    expect(pageNavDirection('/book/anu-k', '/profile/sessions')).toBe('fade');
    expect(pageNavDirection('/profile', '/profile/sessions')).toBe('fade');
  });

  it('does nothing on the first load or the same page', () => {
    expect(pageNavDirection(null, '/')).toBeNull();
    expect(pageNavDirection(undefined, '/blog')).toBeNull();
    expect(pageNavDirection('/blog', '/blog')).toBeNull();
  });

  it('does nothing to or from a staff page', () => {
    expect(pageNavDirection('/admin', '/admin/blogs')).toBeNull();
    expect(pageNavDirection('/', '/admin')).toBeNull();
    expect(pageNavDirection('/staff-login', '/')).toBeNull();
    expect(pageNavDirection('/tasks/open', '/hr')).toBeNull();
  });
});

describe('isStaffPath', () => {
  it('knows the staff portals, the staff login, tasks and the board kit', () => {
    for (const p of ['/admin', '/superadmin/x', '/finance', '/psychologist/sessions', '/marketing', '/marketing/login', '/operations', '/hr', '/staff', '/staff-login', '/tasks', '/tasks/open', '/board-kit']) {
      expect(isStaffPath(p)).toBe(true);
    }
  });

  it('leaves public and client pages out', () => {
    for (const p of ['/', '/profile', '/blog/x', '/book/anu', '/hrm', '/staffing', '/kit', '']) {
      expect(isStaffPath(p)).toBe(false);
    }
  });
});
