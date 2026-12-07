import { Suspense } from 'react';
import AssessmentSessionsPage from '@/components/admin/assessments/AssessmentSessionsPage';

// /admin/assessment-sessions (admin redesign S3.6). The page lives in
// src/components/admin/assessments/: AssessmentSessionsPage (table, count
// tiles, filter panel, saved views, CSV) and AssessmentDrawer; PARITY.md
// there maps every field of the old 634-line page. It reads the URL
// (filters, ?assessment=, ?open=), hence Suspense, and wraps itself in its
// own BoardRoot.
export const metadata = { title: 'Assessment sessions' };

export default function AdminAssessmentSessionsPage() {
  return (
    <Suspense fallback={null}>
      <AssessmentSessionsPage />
    </Suspense>
  );
}
