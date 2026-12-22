import { AssessmentFlow, assessmentMetadata } from '@/components/features/assessments';

/** /assessments/dass-21 (story 5.1): a public assessment. This folder wins over the CMS page of the same name. */
export const metadata = assessmentMetadata('dass-21');

export default function Page() {
  return <AssessmentFlow slug="dass-21" />;
}
