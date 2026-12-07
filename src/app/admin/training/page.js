import { Suspense } from 'react';
import TrainingPage from '@/components/admin/training/TrainingPage';

// /admin/training (admin redesign Phase 5). The page lives in
// src/components/admin/training/: TrainingPage (courses section, progress
// table, filter panel, saved views), CourseDrawer (?course=<id>, lessons)
// and LearnerDrawer (?person=<key>), and the form drawers that replace the
// old modals; PARITY.md there maps every action of the old page.
// It reads the URL (filters, ?course=, ?open=), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Training' };

export default function AdminTrainingPage() {
  return (
    <Suspense fallback={null}>
      <TrainingPage />
    </Suspense>
  );
}
