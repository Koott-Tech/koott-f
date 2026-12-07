import { Suspense } from 'react';
import AssessmentPagesPage from '@/components/admin/assessmentPages/AssessmentPagesPage';

// /superadmin/assessments (admin redesign S7.3): the Assessment pages list (src/components/admin/assessmentPages/). New and Edit open the builder under /admin.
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
