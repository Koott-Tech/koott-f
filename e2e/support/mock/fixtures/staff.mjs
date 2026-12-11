// The few staff answers the staff page journey (story 10.3, staff-pages.journey.mjs)
// needs once the Next server has let a staff member in: empty but successful, as
// koott-b answers a portal with nothing in it. The pages' own data is not under
// test there, only that the right role gets the page and the right menu.
//   GET /coupons/admin        → { coupons: [] }                     (the admin Coupons page)
//   GET /refunds/count        → { open: 0 }                         (Operations' refund button)
//   GET /admin/nav-counts     → every count 0                       (the admin shell's badges)
//   GET /admin/views          → { shared: [], mine: [] }            (saved views)
//   GET /admin/sessions/all   → no sessions                         (Operations' Today)
//   GET /leads                → no leads                            (Operations' Today)
//   GET /tasks                → no tasks                            (task lists)
//   GET /tasks/notifications  → { notifications: [], unread: 0 }    (the task dock)

/** GET /coupons/admin → data */
export const adminCoupons = () => ({ coupons: [] });

/** GET /refunds/count → data */
export const openRefunds = () => ({ open: 0 });

/** GET /admin/nav-counts → data */
export const navCounts = () => ({ tasksOpen: 0, inboxUnread: 0, rescheduleRequests: 0, leadsToCall: 0, sessionsToMark: 0 });

/** GET /admin/views → data */
export const savedViews = () => ({ shared: [], mine: [] });

/** GET /admin/sessions/all → data */
export const allSessions = () => ({ sessions: [], pagination: { total: 0, page: 1, limit: 50 } });

/** GET /leads → data */
export const leads = () => ({ leads: [], counts: {} });

/** GET /tasks → data */
export const tasks = () => ({ tasks: [], me: {} });

/** GET /tasks/notifications → data */
export const taskNotifications = () => ({ notifications: [], unread: 0 });
