'use client';

import HeroPagesList from '../cms/HeroPagesList';
import { ASSESSMENT_PAGES } from './assessmentPagesData';

/**
 * AssessmentPagesPage: /admin/assessments and /marketing/assessments
 * (admin redesign S7.3; /superadmin/assessments is a 308 to /admin since
 * story 9.2; was the old
 * app/admin/assessments/page.js). Table, filter panel, the drawer
 * (?assessmentPage=<id>), typed-confirm delete; New and Edit go to the
 * builder under /marketing for Marketing's page, else /admin. PARITY.md maps
 * the old page. Must sit inside <Suspense>.
 */
export default function AssessmentPagesPage() {
  return <HeroPagesList kind={ASSESSMENT_PAGES} />;
}
