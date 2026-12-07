import { Suspense } from 'react';
import BetterParentingPage from '@/components/admin/betterParenting/BetterParentingPage';

// /superadmin/better-parenting (admin redesign S7.3): the Better Parenting list (src/components/admin/betterParenting/). New and Edit open the builder under /admin.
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
