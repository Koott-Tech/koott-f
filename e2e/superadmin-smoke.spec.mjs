// Smoke test per superadmin Finance and Psychologist page (redesign Phase 6).
// Pages and their mocked answers: e2e/support/smokePages.mjs.
import { smokeTests } from './support/smoke.mjs';
import { FINANCE_PAGES, PSYCHOLOGIST_PAGES } from './support/smokePages.mjs';

smokeTests([...FINANCE_PAGES, ...PSYCHOLOGIST_PAGES]);
