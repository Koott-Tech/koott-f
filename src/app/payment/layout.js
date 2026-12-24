import { PageShell } from '@/components/site/PageShell';

// Drawn per request, never kept: a kept page carries the address, query and all, of whoever made
// Next draw it anew (e2e/journeys/private-pages.journey.mjs).
export const dynamic = 'force-dynamic';

// An app screen's frame (story 2.1, requirement 12): the solid header at every
// width and the WhatsApp button; no footer (booking, login and account screens
// never show it). Story 4.2: the app frame's 1100 column, for Booking's own
// payment states (features/booking/paymentResult).
export default function AppScreenFrame({ children }) {
  return <PageShell frame="app" footer={false}>{children}</PageShell>;
}
