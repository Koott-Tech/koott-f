import { Suspense } from 'react';
import TeamsPage from '@/components/admin/teams/TeamsPage';

// /admin/teams (admin redesign Phase 5). The page lives in
// src/components/admin/teams/: TeamsPage (table, filter panel, saved views),
// TeamDrawer (?team=<id>, members) and the team form drawer; PARITY.md there
// maps every action of the old page. It reads the URL (filters, ?team=,
// ?open=), hence Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Teams' };

export default function AdminTeamsPage() {
  return (
    <Suspense fallback={null}>
      <TeamsPage />
    </Suspense>
  );
}
