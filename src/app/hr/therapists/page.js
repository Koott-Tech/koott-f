import { Suspense } from 'react';
import TherapistsPage from '@/components/admin/therapists/TherapistsPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Therapists page as /admin/therapists (admin redesign S3.5).
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Therapists' };

export default function HrTherapistsPage() {
  return (
    <Suspense fallback={null}>
      <TherapistsPage />
    </Suspense>
  );
}
