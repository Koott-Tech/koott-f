// Smoke test per page of the staff dashboards that reuse the redesigned
// admin pages (/hr, /marketing, /operations, /staff), each as its own role.
// Pages and their mocked answers: e2e/support/smokePages.mjs.
import { smokeTests } from './support/smoke.mjs';
import { DASHBOARD_PAGES } from './support/smokePages.mjs';

smokeTests(DASHBOARD_PAGES);
