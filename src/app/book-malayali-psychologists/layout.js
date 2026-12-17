import { PageShell } from '@/components/site/PageShell';

// The site frame for the therapist listing (story 4.1): the marketing column
// (1200, gutters 16 / 24 / 24), the footer and the WhatsApp button. No site
// header: the listing draws Home's 2.0 top bar itself (features/listing).
export default function ListingLayout({ children }) {
  return <PageShell frame="marketing" header="none">{children}</PageShell>;
}
