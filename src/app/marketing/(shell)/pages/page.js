import EditPagesPage from '@/components/admin/marketing/EditPagesPage';

// The site's pages: content and SEO (admin redesign S7.2). It holds its own
// BoardRoot; no date range.
export const metadata = {
  title: 'Edit pages',
  robots: { index: false, follow: false },
};

export default function MarketingEditPagesRoute() {
  return <EditPagesPage />;
}
