// Assessment pages (admin redesign S7.3): the CMS list of /assessments/<slug>
// pages. The shared shape and helpers are in ../cms/heroPages.js; the list is
// ../cms/HeroPagesList.jsx. The builder stays a full page
// (assessments/create, assessments/edit/:id) under /admin and /marketing.
//
// GET /api/assessments/admin?limit=200 → { assessments, pagination }.
// Admins, superadmins and Marketing (koott-b routes/assessments.js,
// allowRoles('marketing')).
//   DELETE /assessments/admin/:id   removes the page (no undo)
//
// URL keys: q, status; drawer assessmentPage=<id> (open=<id> maps to it).
import { heroPagesKind } from '../cms/heroPages';
import { muted } from '../cms/cmsParts';

/** The drawer's URL key: ?assessmentPage=<id>. */
export const ASSESSMENT_PAGE_DRAWER_KEY = 'assessmentPage';

/**
 * The builder lives under /admin and /marketing only. Anything else uses
 * /admin's: superadmins use /admin/assessments (/superadmin/assessments is a
 * 308 to it since story 9.2; its old /create link went nowhere).
 */
export const assessmentEditorBase = (dashBase) => (dashBase === '/marketing' ? '/marketing' : '/admin');

export const ASSESSMENT_PAGES = heroPagesKind({
  id: 'assessment-pages',
  endpoint: '/assessments/admin',
  listField: 'assessments',
  drawerKey: ASSESSMENT_PAGE_DRAWER_KEY,
  publicBase: '/assessments',
  editorBase: assessmentEditorBase,
  detailRows: (p) => [
    ['Category', p.category || muted('None')],
    ['Menu order', p.menu_order ?? muted('—')],
  ],
  text: {
    heading: 'Assessment pages',
    description: 'Pages on koott.in/assessments. Open one for its summary; Edit opens the page builder.',
    noun: 'assessment pages',
    one: 'Assessment page',
    newLabel: 'New assessment page',
    empty: 'No assessment pages yet.',
    search: 'Search assessment pages',
  },
});
