import { PageShell } from '@/components/site/PageShell';

// The booking flow's frame (story 2.1, requirement 11): below 768 the flow's own
// back button and therapist chip are the top bar, so the solid header shows from
// 768 only. A full-screen checkout: no footer, no WhatsApp button (BookingFlow
// offers its own WhatsApp help).
export default function BookingFrame({ children }) {
  return <PageShell phoneHeader={false} footer={false} whatsapp={false}>{children}</PageShell>;
}
