import { Suspense } from 'react';
import BetterParentingPage from '@/components/admin/betterParenting/BetterParentingPage';

// /admin/better-parenting (admin redesign S7.3): the Better Parenting list from src/components/admin/betterParenting/ (PARITY.md there maps the old page). The builder routes (create, edit/[id]) stay as they were.
// It reads the URL (filters, the drawer, ?open=), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Better Parenting' };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BetterParentingPage />
    </Suspense>
  );
}
