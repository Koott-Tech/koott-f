import { Suspense } from 'react';
import TherapistGroupsPage from '@/components/admin/therapistGroups/TherapistGroupsPage';

// /admin/therapist-groups (admin redesign S3.5). The page lives in
// src/components/admin/therapistGroups/: groups, members, the booking-page
// order and the group report; PARITY.md there maps the old page. It reads
// the URL (member filters, the report's dates), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Therapist groups' };

export default function AdminTherapistGroupsPage() {
  return (
    <Suspense fallback={null}>
      <TherapistGroupsPage />
    </Suspense>
  );
}
