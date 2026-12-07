import { Suspense } from 'react';
import DocumentsPage from '@/components/admin/documents/DocumentsPage';

// /admin/documents (admin redesign Phase 5). The page lives in
// src/components/admin/documents/: DocumentsPage (table, filter panel, saved
// views, the document drawer ?document=<id>) and the form drawers that
// replace the old modal; PARITY.md there maps every action of the old page.
// It reads the URL (filters, ?document=, ?open=), hence Suspense, and wraps
// itself in its own BoardRoot.
export const metadata = { title: 'Documents' };

export default function AdminDocumentsPage() {
  return (
    <Suspense fallback={null}>
      <DocumentsPage />
    </Suspense>
  );
}
