import { Suspense } from 'react';
import LeadSourcesPage from '@/components/admin/leadSources/LeadSourcesPage';

// /admin/lead-sources (admin redesign Phase 5). The report lives in
// src/components/admin/leadSources/ (stat cards, chart, the per-source table
// with CSV, the channel tables); PARITY.md there maps the old page. It reads
// the URL (the period and dates), hence Suspense, and wraps itself in its
// own BoardRoot. /marketing/lead-sources renders the same page.
export const metadata = { title: 'Lead sources' };

export default function AdminLeadSourcesPage() {
  return (
    <Suspense fallback={null}>
      <LeadSourcesPage />
    </Suspense>
  );
}
