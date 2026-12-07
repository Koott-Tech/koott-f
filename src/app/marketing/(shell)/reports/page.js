import ReportsPage from '@/components/admin/marketing/ReportsPage';

// Every detailed report; each opens /marketing/reports/<name> (admin redesign
// S7.2). It holds its own BoardRoot.
export const metadata = {
  title: 'Reports',
  robots: { index: false, follow: false },
};

export default function MarketingReportsRoute() {
  return <ReportsPage />;
}
