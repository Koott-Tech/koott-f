'use client';

import { use } from 'react';
import AssessmentPage from '@/components/admin/assessmentPages/builder/AssessmentPage';

// Edit an Assessment page (story 16.3c): the builder lives in
// src/components/admin/assessmentPages/builder/. /marketing/assessments/edit/[id]
// re-exports this page.
export default function EditAssessmentPage(props) {
  const params = use(props.params);
  return <AssessmentPage id={params?.id} />;
}
