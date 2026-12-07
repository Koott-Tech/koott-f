import { Suspense } from 'react';
import PeoplePage from '@/components/admin/people/PeoplePage';

// /admin/people (admin redesign Phase 5). The page lives in
// src/components/admin/people/: PeoplePage (table, filter panel, saved
// views), PersonDrawer (?person=<key>) and the form drawers that replace the
// old modals; PARITY.md there maps every action of the old page.
// It reads the URL (filters, ?person=, ?open=), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'People' };

export default function AdminPeoplePage() {
  return (
    <Suspense fallback={null}>
      <PeoplePage therapistsHref="/admin/therapists" />
    </Suspense>
  );
}
