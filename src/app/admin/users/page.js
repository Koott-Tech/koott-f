import { Suspense } from 'react';
import ClientsPage from '@/components/admin/clients/ClientsPage';

// /admin/users: Clients (admin redesign S3.2; was the Users page). The page
// lives in src/components/admin/clients/: ClientsPage (table, new / edit /
// delete), ClientDrawer and ClientLink; PARITY.md there maps the old page's
// actions. It reads the URL (?search=, ?client=, ?open=), hence Suspense,
// and wraps itself in its own BoardRoot. /operations/clients re-exports it.
export const metadata = { title: 'Clients' };

export default function AdminClientsPage() {
  return (
    <Suspense fallback={null}>
      <ClientsPage />
    </Suspense>
  );
}
