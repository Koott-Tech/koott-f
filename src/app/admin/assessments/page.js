import { Suspense } from 'react';
import AssessmentPagesPage from '@/components/admin/assessmentPages/AssessmentPagesPage';

// /admin/assessments (admin redesign S7.3): the Assessment pages list from src/components/admin/assessmentPages/ (PARITY.md there maps the old page). The builder routes (create, edit/[id]) stay as they were.
// It reads the URL (filters, the drawer, ?open=), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Assessment pages' };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <AssessmentPagesPage />
    </Suspense>
  );
}
