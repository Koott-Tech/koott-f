import MarketingDashboard from '@/components/marketing/MarketingDashboard';

// The old marketing dashboard, kept only for the analytics sections not yet
// built as their own pages (S7.2 wave 3): Real-time, Live feed, Reports,
// Bookings & slots and Edit pages. Not in the nav; Highlights and Traffic
// link here ("Reports & more", "View report"). ?section= picks the section.
export const metadata = {
  title: 'Reports & more',
  robots: { index: false, follow: false },
};

export default function MarketingSectionsPage() {
  return <MarketingDashboard />;
}
