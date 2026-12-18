import { PageShell } from '@/components/site/PageShell';

// The site frame for this page: the reading column (720) under the solid
// header, the footer and the WhatsApp button (story 2.1; story 6.1 moved it
// onto the reading frame).
export default function SiteFrameLayout({ children }) {
  return <PageShell frame="reading">{children}</PageShell>;
}
