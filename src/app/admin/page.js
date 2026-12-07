import { Suspense } from 'react';
import HomePage from '@/components/admin/home/HomePage';

// /admin: Home (admin redesign S3.3). The page lives in
// src/components/admin/home/: TodayQueue (sessions today, needs marking,
// leads to call, requests, overdue tasks) on top, MetricsSection (period
// picker, KPIs, funnel, therapist utilisation) below. PARITY.md there maps
// the old dashboard. No role check here: the admin layout's shell
// (AdminShell, shellAccess) lets only admins and superadmins in. It reads the
// URL (?period=, ?client=), hence Suspense, and wraps itself in its own
// BoardRoot.
export const metadata = { title: 'Home' };

export default function AdminHomePage() {
  return (
    <Suspense fallback={null}>
      <HomePage />
    </Suspense>
  );
}
