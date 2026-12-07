import { Suspense } from 'react';
import CouponsPage from '@/components/admin/coupons/CouponsPage';

// /admin/coupons (admin redesign Phase 5). The page lives in
// src/components/admin/coupons/: CouponsPage (table, filter panel, saved
// views, the coupon drawer ?coupon=<id>) and the coupon form drawer that
// replaces the old inline form; PARITY.md there maps every action of the
// old page. It reads the URL (filters, ?coupon=, ?open=), hence Suspense,
// and wraps itself in its own BoardRoot.
export const metadata = { title: 'Coupons' };

export default function AdminCouponsPage() {
  return (
    <Suspense fallback={null}>
      <CouponsPage />
    </Suspense>
  );
}
