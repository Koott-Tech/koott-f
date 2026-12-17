import { Suspense } from 'react';
import ClientsPage from '@/components/admin/clients/ClientsPage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Clients page as /admin/users (admin redesign S3.2). It
// reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Clients' };

export default function OperationsClientsPage() {
  return (
    <Suspense fallback={null}>
      <ClientsPage />
    </Suspense>
  );
}
