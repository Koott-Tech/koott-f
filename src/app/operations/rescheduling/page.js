import { Suspense } from 'react';
import ReschedulingPage from '@/components/admin/rescheduling/ReschedulingPage';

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
