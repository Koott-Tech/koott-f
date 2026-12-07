import { Suspense } from 'react';
import CareersPage from '@/components/admin/careers/CareersPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Careers list as /admin/careers (admin redesign Phase 5).
// HR may call every action on it (allowRoles('hr')); New and Edit open
// /hr/careers/new and /hr/careers/:id/edit.
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Job postings' };

export default function HrCareersPage() {
  return (
    <Suspense fallback={null}>
      <CareersPage />
    </Suspense>
  );
}
