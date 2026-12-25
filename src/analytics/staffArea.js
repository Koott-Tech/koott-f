/**
 * The pages where staff work. Nobody is counted there, no ad platform is told, Google's and
 * Meta's scripts are not loaded, and no cookie choice is asked.
 *
 * koott-b drops the events of the same pages (analytics/registry.js UNTRACKED): a new staff
 * portal goes into both lists. A test holds this one against the portals of lib/staffRoles.
 */
const STAFF_AREA = /^\/(admin|superadmin|finance|hr|operations|staff|staff-login|tasks|psychologist|event-organizer|marketing|dev)(\/|$)/;

export const isStaffArea = (pathname) => STAFF_AREA.test(pathname || '');
