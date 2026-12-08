import WhatsNewPage from '@/components/admin/whatsNew/WhatsNewPage';

// /admin/whats-new: the redesign guide and its guided tours (8 Dec 2026).
// The page lives in src/components/admin/whatsNew/; the tours in
// src/components/admin/tour/. Linked from the top bar's "What's new".
export const metadata = { title: 'What’s new' };

export default function AdminWhatsNewPage() {
  return <WhatsNewPage />;
}
