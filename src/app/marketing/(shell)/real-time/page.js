import RealTimePage from '@/components/admin/marketing/RealTimePage';

// Who is on the site now; refreshes only while the tab is visible (admin
// redesign S7.2). It holds its own Suspense and BoardRoot.
export const metadata = {
  title: 'Real-time',
  robots: { index: false, follow: false },
};

export default function MarketingRealTimeRoute() {
  return <RealTimePage />;
}
