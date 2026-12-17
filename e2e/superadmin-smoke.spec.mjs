// Smoke test per Finance and Psychologist page as a superadmin (redesign Phase
// 6): since story 16.1 (K1) these are the portals' own /finance/* and
// /psychologist/* pages, in the superadmin's menu. Pages and their mocked
// answers: e2e/support/smokePages.mjs.
import { smokeTests } from './support/smoke.mjs';
import { FINANCE_PAGES, PSYCHOLOGIST_PAGES } from './support/smokePages.mjs';

smokeTests([...FINANCE_PAGES, ...PSYCHOLOGIST_PAGES]);
