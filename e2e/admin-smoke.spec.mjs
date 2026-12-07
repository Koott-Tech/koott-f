// Smoke test per admin page (redesign Phase 6): the shell, the page's
// content and its drawer render with no uncaught or console errors. Pages
// and their mocked answers: e2e/support/smokePages.mjs.
import { smokeTests } from './support/smoke.mjs';
import { ADMIN_PAGES } from './support/smokePages.mjs';

smokeTests(ADMIN_PAGES);
