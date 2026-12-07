import { Suspense } from 'react';
import DocumentsPage from '@/components/admin/documents/DocumentsPage';
// The staff layout doesn't load BoardUI's sheet, so this route does. It is
// safe on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

// "My documents" for staff (developers, designers…): the same page as
// /admin/documents in self-service mode (`mine`): only your own documents
// (the server returns only those to anyone but HR / Admin, and the page
// pins the list to you), no person column or filter, no saved views, no
// Remove (HR only). It reads the URL, hence Suspense; it wraps itself in
// its own BoardRoot.
export const metadata = { title: 'My documents' };

export default function StaffDocumentsPage() {
  return (
    <Suspense fallback={null}>
      <DocumentsPage mine />
    </Suspense>
  );
}
