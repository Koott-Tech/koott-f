import { Suspense } from 'react';
import TeamsPage from '@/components/admin/teams/TeamsPage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same Teams page as /admin/teams (admin redesign Phase 5).
// It reads the URL, hence Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Teams' };

export default function HrTeamsPage() {
  return (
    <Suspense fallback={null}>
      <TeamsPage />
    </Suspense>
  );
}
