import TrafficPage from '@/components/admin/marketing/TrafficPage';

// Traffic (admin redesign S7.2). It reads the range from the URL;
// TrafficPage holds its own Suspense and BoardRoot.
export const metadata = {
  title: 'Traffic',
  robots: { index: false, follow: false },
};

export default function MarketingTrafficPage() {
  return <TrafficPage />;
}
