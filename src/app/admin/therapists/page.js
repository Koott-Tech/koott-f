import { Suspense } from 'react';
import TherapistsPage from '@/components/admin/therapists/TherapistsPage';

// /admin/therapists (admin redesign S3.5). The page lives in
// src/components/admin/therapists/: TherapistsPage (table, filter panel,
// saved views), TherapistDrawer (?therapist=<id>) and the form drawers that
// replace the old modals; PARITY.md there maps every action of the old page.
// It reads the URL (filters, ?therapist=, ?open=), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Therapists' };

export default function AdminTherapistsPage() {
  return (
    <Suspense fallback={null}>
      <TherapistsPage />
    </Suspense>
  );
}
