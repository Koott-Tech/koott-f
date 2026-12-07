import { Suspense } from 'react';
import ApplicationsPage from '@/components/admin/applications/ApplicationsPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Job applications page as /admin/applications (admin
// redesign Phase 5). It reads the URL, hence Suspense; it wraps itself in
// its own BoardRoot.
export const metadata = { title: 'Applications' };

export default function HrApplicationsPage() {
  return (
    <Suspense fallback={null}>
      <ApplicationsPage />
    </Suspense>
  );
}
