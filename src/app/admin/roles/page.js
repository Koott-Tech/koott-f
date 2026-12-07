import { Suspense } from 'react';
import RolesPage from '@/components/admin/roles/RolesPage';

// /admin/roles: Roles and access (admin redesign Phase 4), superadmins only.
// The page lives in src/components/admin/roles/: RolesPage (staff table and
// the role access table), StaffDrawer (details, role picker, History). It
// reads ?staff= from the URL (useDrawerParam), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Roles and access' };

export default function AdminRolesPage() {
  return (
    <Suspense fallback={null}>
      <RolesPage />
    </Suspense>
  );
}
