import { Suspense } from 'react';
import ReschedulingPage from '@/components/admin/rescheduling/ReschedulingPage';
// The Operations layout doesn't load BoardUI's sheet, so this route does. It
// is safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same ReschedulingPage as /admin/rescheduling (admin redesign
// S3.6). It reads the URL, hence Suspense; it wraps itself in its own
// BoardRoot.
export const metadata = { title: 'Rescheduling' };

export default function OperationsReschedulingPage() {
  return (
    <Suspense fallback={null}>
      <ReschedulingPage />
    </Suspense>
  );
}
