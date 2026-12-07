import { Suspense } from 'react';
import TrainingPage from '@/components/admin/training/TrainingPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Training page as /admin/training (admin redesign Phase 5).
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Training' };

export default function HrTrainingPage() {
  return (
    <Suspense fallback={null}>
      <TrainingPage />
    </Suspense>
  );
}
