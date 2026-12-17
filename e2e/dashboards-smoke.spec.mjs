// Smoke test per page of the other staff dashboards (/finance, /hr, /marketing,
// /operations, /psychologist, /staff), each as its own role, in the one shell
// with that role's menu (story 16.1). Pages and their mocked answers:
// e2e/support/smokePages.mjs.
import { smokeTests } from './support/smoke.mjs';
import { DASHBOARD_PAGES, FINANCE_ROLE_PAGES, PSYCHOLOGIST_ROLE_PAGES } from './support/smokePages.mjs';

smokeTests([...DASHBOARD_PAGES, ...FINANCE_ROLE_PAGES, ...PSYCHOLOGIST_ROLE_PAGES]);
