// Staff at work are no visitors (story 5.3): every portal is in the one list, and nothing public is.
import { isStaffArea } from '../staffArea';
import { DASHBOARD_PREFIXES, PORTAL_ROLES } from '@/lib/staffRoles';

test('every staff portal, the staff sign-in and the task links', () => {
  const pages = [...Object.keys(PORTAL_ROLES), ...DASHBOARD_PREFIXES, '/staff-login', '/marketing/login', '/event-organizer', '/dev'];
  expect(pages.filter((p) => !isStaffArea(p) || !isStaffArea(`${p}/any/page`))).toEqual([]);
});

test('no public page, also when its name begins like a portal', () => {
  expect(['/', '', null, undefined, '/hr-counselling', '/staffing', '/profile/sessions/x', '/book/dr-hr', '/marketing-psychology', '/login'].filter(isStaffArea)).toEqual([]);
});
