import { PageShell } from '@/components/site/PageShell';
// The old type and greens this held page still draws (story 14.1; /ads is kept
// until OQ-5 is answered, 14.3), scoped to `.k-held-page`.
import '@/styles/held-pages.css';

// The site frame for this section (story 2.1): the solid header, the footer and
// the WhatsApp button; the content keeps its own width and top room. The
// content sits in `.k-held-page` (no box of its own); the frame does not.
export default function SiteFrameLayout({ children }) {
  return (
    <PageShell>
      <div className="k-held-page">{children}</div>
    </PageShell>
  );
}
