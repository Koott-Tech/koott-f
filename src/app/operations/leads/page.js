import { Suspense } from 'react';
import LeadsPage from '@/components/admin/leads/LeadsPage';
// The Operations layout doesn't load BoardUI's sheet, so this route does. It
// is safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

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
