import { Suspense } from 'react';
import PeoplePage from '@/components/admin/people/PeoplePage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same People page as /admin/people (admin redesign Phase 5).
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'People' };

export default function HrPeoplePage() {
  return (
    <Suspense fallback={null}>
      <PeoplePage therapistsHref="/hr/therapists" />
    </Suspense>
  );
}
