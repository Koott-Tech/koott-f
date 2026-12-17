import { Suspense } from 'react';
import DocumentsPage from '@/components/admin/documents/DocumentsPage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Documents page as /admin/documents (admin redesign
// Phase 5). It reads the URL, hence Suspense; it wraps itself in its own
// BoardRoot.
export const metadata = { title: 'Documents' };

export default function HrDocumentsPage() {
  return (
    <Suspense fallback={null}>
      <DocumentsPage />
    </Suspense>
  );
}
