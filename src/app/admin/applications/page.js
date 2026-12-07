import { Suspense } from 'react';
import ApplicationsPage from '@/components/admin/applications/ApplicationsPage';

// /admin/applications (admin redesign Phase 5). The page lives in
// src/components/admin/applications/: ApplicationsPage (paged table, filter
// panel, saved views), ApplicationDrawer (?application=<id>) and the
// interview form drawer that replaces the old modal; PARITY.md there maps
// every action of the old page. It reads the URL (filters, ?application=,
// ?open=), hence Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Job applications' };

export default function AdminApplicationsPage() {
  return (
    <Suspense fallback={null}>
      <ApplicationsPage />
    </Suspense>
  );
}
