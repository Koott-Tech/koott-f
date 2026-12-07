import HighlightsPage from '@/components/admin/marketing/HighlightsPage';

// Highlights, the first analytics page (admin redesign S7.2). It reads the
// range from the URL; HighlightsPage holds its own Suspense and BoardRoot.
export const metadata = {
  title: 'Highlights',
  robots: { index: false, follow: false },
};

export default function MarketingHighlightsPage() {
  return <HighlightsPage />;
}
