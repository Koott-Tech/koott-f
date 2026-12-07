import { Suspense } from 'react';
import LeadsPage from '@/components/admin/leads/LeadsPage';

// /admin/leads (admin redesign S3.4). The page lives in
// src/components/admin/leads/: LeadsPage (board and table views, filter
// panel, saved views), LeadDrawer and useLeadActions; PARITY.md there maps
// every action and filter of the old pipeline (ops/LeadsPipeline) to its new
// place. It reads the URL (filters, ?view=, ?lead=, ?open=), hence Suspense,
// and wraps itself in its own BoardRoot.
export const metadata = { title: 'Leads' };

export default function AdminLeadsPage() {
  return (
    <Suspense fallback={null}>
      <LeadsPage />
    </Suspense>
  );
}
