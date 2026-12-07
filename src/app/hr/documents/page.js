import { Suspense } from 'react';
import DocumentsPage from '@/components/admin/documents/DocumentsPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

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
