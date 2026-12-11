import { PageShell } from '@/components/site/PageShell';

// An app screen's frame (story 2.1, requirement 12): the solid header at every
// width and the WhatsApp button; no footer (booking, login and account screens
// never show it).
export default function AppScreenFrame({ children }) {
  return <PageShell footer={false}>{children}</PageShell>;
}
