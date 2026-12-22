import { AssessmentFlow, assessmentMetadata } from '@/components/features/assessments';

/** /assessments/big-five (story 5.1): a public assessment. This folder wins over the CMS page of the same name. */
export const metadata = assessmentMetadata('big-five');

export default function Page() {
  return <AssessmentFlow slug="big-five" />;
}
