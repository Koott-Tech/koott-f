import { PageShell } from '@/components/site/PageShell';

// The ad landing pages' frame (story 2.1, requirement 13): no site header, since
// the page draws its own top bar inside its frozen content area (its menu
// button opens SiteMenu); the footer and the WhatsApp button as elsewhere.
export default function AdLandingLayout({ children }) {
  return <PageShell header="none">{children}</PageShell>;
}
