'use client';

/**
 * Finance → Groups. Read-only sales, sessions and slots per therapist group.
 * Groups are created and filled by admins (Admin → Therapist groups).
 *
 * Admin redesign Phase 5: the same report as /admin/therapist-groups
 * (GroupsReport; financeApi only), in place of the old
 * TherapistGroupsReport. The range is in the URL (dateFrom / dateTo; this
 * IST month by default, as before). It reads the URL, hence Suspense.
 */

import { Suspense } from 'react';
import GroupsReport from '@/components/admin/therapistGroups/GroupsReport';
import { FinancePage } from '@/components/finance/financeUi';

export default function FinanceGroupsPage() {
  return (
    <FinancePage maxWidth="max-w-[1280px]" title="Therapist groups" description="Sales, sessions and open slots per group. Groups are set up by admins.">
      <Suspense fallback={null}>
        <GroupsReport />
      </Suspense>
    </FinancePage>
  );
}
