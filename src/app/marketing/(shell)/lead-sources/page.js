import { Suspense } from 'react';
import LeadSourcesPage from '@/components/admin/leadSources/LeadSourcesPage';

// Shared with Admin - one page, not a copy: the same Lead sources report as
// /admin/lead-sources (admin redesign Phase 5). Marketing may call all of it:
// GET /leads/sources (and its CSV) is allowRoles('operations', 'marketing'),
// and saved views (/admin/views) let Marketing in. It reads the URL, hence
// Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Lead sources' };

export default function MarketingLeadSourcesPage() {
  return (
    <Suspense fallback={null}>
      <LeadSourcesPage />
    </Suspense>
  );
}
