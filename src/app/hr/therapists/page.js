import { Suspense } from 'react';
import TherapistsPage from '@/components/admin/therapists/TherapistsPage';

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
