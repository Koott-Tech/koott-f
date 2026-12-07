import { Suspense } from 'react';
import ClientsPage from '@/components/admin/clients/ClientsPage';
// The Operations layout doesn't load BoardUI's sheet, so this route does. It
// is safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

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
