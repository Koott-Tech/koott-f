import { Suspense } from 'react';
import LeadsPage from '@/components/admin/leads/LeadsPage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Leads page as /admin/leads (admin redesign S3.4). It reads
// the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Leads' };

export default function OperationsLeadsPage() {
  return (
    <Suspense fallback={null}>
      <LeadsPage />
    </Suspense>
  );
}
