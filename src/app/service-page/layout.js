import { PageShell } from '@/components/site/PageShell';
import '@/styles/sticky-page.css';

// The therapist profile's frame (story 2.1, requirement 11): below 768 its hero
// carries back and share, so the solid header shows from 768 only. The footer
// shows; the WhatsApp button does not (it would cover the sticky Book button).
export default function TherapistProfileFrame({ children }) {
  return <PageShell phoneHeader={false} whatsapp={false}>{children}</PageShell>;
}
