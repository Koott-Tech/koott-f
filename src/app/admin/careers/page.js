import { Suspense } from 'react';
import CareersPage from '@/components/admin/careers/CareersPage';

// /admin/careers (admin redesign Phase 5). The list lives in
// src/components/admin/careers/: CareersPage (table, filter panel, saved
// views, the job drawer ?career=<id>); PARITY.md there maps every action of
// the old page. New and Edit go to the full-page editors (careers/new,
// careers/[id]/edit), which render CareerEditor (story 16.3a). It reads the URL (filters,
// ?career=, ?open=), hence Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Careers' };

export default function AdminCareersPage() {
  return (
    <Suspense fallback={null}>
      <CareersPage />
    </Suspense>
  );
}
