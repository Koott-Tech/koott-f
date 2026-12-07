import { Suspense } from 'react';
import AssessmentPagesPage from '@/components/admin/assessmentPages/AssessmentPagesPage';

// /marketing/assessments (admin redesign S7.3): the same Assessment pages list as /admin/assessments. New and Edit open /marketing/assessments/create and /marketing/assessments/edit/:id.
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
