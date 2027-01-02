import { PageShell } from '@/components/site/PageShell';

// The ad landing pages' frame: the site's navbar, footer and WhatsApp button, as elsewhere.
export default function AdLandingLayout({ children }) {
  return <PageShell>{children}</PageShell>;
}
