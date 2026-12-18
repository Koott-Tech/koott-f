'use client';

import AssessmentPage from '@/components/admin/assessmentPages/builder/AssessmentPage';

// A new Assessment page (story 16.3c): the builder lives in
// src/components/admin/assessmentPages/builder/. /marketing/assessments/create
// re-exports this page.
export default function CreateAssessmentPage() {
  return <AssessmentPage />;
}
