import { Suspense } from 'react';
import AccessLogPage from '@/components/admin/accessLog/AccessLogPage';

// /admin/access-log (admin redesign Phase 5). The page lives in
// src/components/admin/accessLog/: AccessLogPage (paged table, filter panel,
// saved views, the entry drawer ?entry=<id>, and the client drawer for
// client records); PARITY.md there maps every filter of the old page. It
// reads the URL (filters, ?entry=, ?client=, ?open=), hence Suspense, and
// wraps itself in its own BoardRoot.
export const metadata = { title: 'Access log' };

export default function AdminAccessLogPage() {
  return (
    <Suspense fallback={null}>
      <AccessLogPage />
    </Suspense>
  );
}
