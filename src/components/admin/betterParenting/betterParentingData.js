// Better Parenting (admin redesign S7.3): the CMS list of
// /better-parenting/<slug> pages. The shared shape and helpers are in
// ../cms/heroPages.js; the list is ../cms/HeroPagesList.jsx. The builder
// stays a full page under /admin only (better-parenting/create,
// better-parenting/edit/:id).
//
// GET /api/better-parenting/admin?limit=200 → { pages, pagination }.
// Admins and superadmins only (koott-b routes/betterParenting.js,
// requireAdmin), as the old page's own role check.
//   DELETE /better-parenting/admin/:id   removes the page (no undo)
//
// URL keys: q, status; drawer parentingPage=<id> (open=<id> maps to it).
import { heroPagesKind } from '../cms/heroPages';
import { muted } from '../cms/cmsParts';

/** The drawer's URL key: ?parentingPage=<id>. */
export const PARENTING_PAGE_DRAWER_KEY = 'parentingPage';

export const BETTER_PARENTING = heroPagesKind({
  id: 'better-parenting',
  endpoint: '/better-parenting/admin',
  listField: 'pages',
  drawerKey: PARENTING_PAGE_DRAWER_KEY,
  publicBase: '/better-parenting',
  // The builder is under /admin only, as before (superadmins open it there).
  editorBase: () => '/admin',
  detailRows: (p) => [['Menu order', p.menu_order ?? muted('—')]],
  text: {
    heading: 'Better Parenting',
    description: 'Pages on koott.in/better-parenting. Open one for its summary; Edit opens the page builder.',
    noun: 'Better Parenting pages',
    one: 'Better Parenting page',
    newLabel: 'New page',
    empty: 'No Better Parenting pages yet.',
    search: 'Search Better Parenting pages',
  },
});
