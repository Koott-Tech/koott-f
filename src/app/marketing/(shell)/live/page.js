import LiveFeedPage from '@/components/admin/marketing/LiveFeedPage';

// The live activity feed, with a pause button (admin redesign S7.2). It holds
// its own Suspense and BoardRoot.
export const metadata = {
  title: 'Live feed',
  robots: { index: false, follow: false },
};

export default function MarketingLiveFeedRoute() {
  return <LiveFeedPage />;
}
