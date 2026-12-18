import { PageShell } from '@/components/site/PageShell';

// The site frame for this section (story 2.1): the solid header, the footer and
// the WhatsApp button; the content keeps its own width and top room.
export default function SiteFrameLayout({ children }) {
  return <PageShell>{children}</PageShell>;
}
