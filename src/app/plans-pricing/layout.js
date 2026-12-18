import { PageShell } from '@/components/site/PageShell';

// The site frame for this page: the marketing column (1200) under the solid
// header, the footer and the WhatsApp button (story 2.1; story 8.2 moved Pricing
// onto the marketing frame).
export default function SiteFrameLayout({ children }) {
  return <PageShell frame="marketing">{children}</PageShell>;
}
