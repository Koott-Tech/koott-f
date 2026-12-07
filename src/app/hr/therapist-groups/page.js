import { Suspense } from 'react';
import TherapistGroupsPage from '@/components/admin/therapistGroups/TherapistGroupsPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same page as /admin/therapist-groups (admin redesign S3.5).
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Therapist groups' };

export default function HrTherapistGroupsPage() {
  return (
    <Suspense fallback={null}>
      <TherapistGroupsPage />
    </Suspense>
  );
}
