import { Suspense } from 'react';
import PeoplePage from '@/components/admin/people/PeoplePage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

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
