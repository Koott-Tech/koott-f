import { Suspense } from 'react';
import ReschedulingPage from '@/components/admin/rescheduling/ReschedulingPage';

// /admin/rescheduling (admin redesign S3.6). The page lives in
// src/components/admin/rescheduling/: ReschedulingPage (table, filter panel,
// saved views), RescheduleDrawer and the Decline form drawer; PARITY.md
// there maps every action and field of the old 625-line page. It reads the
// URL (filters, ?request=, ?open=), hence Suspense, and wraps itself in its
// own BoardRoot.
export const metadata = { title: 'Rescheduling' };

export default function AdminReschedulingPage() {
  return (
    <Suspense fallback={null}>
      <ReschedulingPage />
    </Suspense>
  );
}
