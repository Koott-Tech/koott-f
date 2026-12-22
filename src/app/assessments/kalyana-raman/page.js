import { AssessmentFlow, assessmentMetadata } from '@/components/features/assessments';

/** /assessments/kalyana-raman (story 5.1): a public assessment. This folder wins over the CMS page of the same name. */
export const metadata = assessmentMetadata('kalyana-raman');

export default function Page() {
  return <AssessmentFlow slug="kalyana-raman" />;
}
