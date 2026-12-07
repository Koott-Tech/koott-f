import { Suspense } from 'react';
import BoardRoot from '@/components/admin/BoardRoot';
import KitTableDemo from '@/components/admin/kitDemo/KitTableDemo';

// The Phase 2 table demo (admin redesign): AdminTable, filters, saved views,
// drawers and risky actions on 1,000 fake bookings held in memory. The admin
// layout loads the BoardUI stylesheet and checks the signed-in role, as for
// /admin/kit. The demo reads the URL (filters, ?booking=), hence Suspense.
export const metadata = { title: 'Table demo' };

export default function AdminKitTablePage() {
  return (
    <BoardRoot>
      <Suspense fallback={null}>
        <KitTableDemo />
      </Suspense>
    </BoardRoot>
  );
}
