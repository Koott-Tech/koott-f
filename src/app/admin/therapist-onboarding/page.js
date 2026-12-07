import { Suspense } from 'react';
import TherapistOnboardingPage from '@/components/admin/therapistOnboarding/TherapistOnboardingPage';

// /admin/therapist-onboarding (admin redesign Phase 5). The page lives in
// src/components/admin/therapistOnboarding/: TherapistOnboardingPage (table,
// filter panel, saved views) and OnboardingDrawer (?onboarding=<id>);
// PARITY.md there maps every action of the old page. It reads the URL
// (filters, ?onboarding=, ?open=), hence Suspense, and wraps itself in its
// own BoardRoot.
export const metadata = { title: 'Therapist onboarding' };

export default function AdminTherapistOnboardingPage() {
  return (
    <Suspense fallback={null}>
      <TherapistOnboardingPage base="/admin" />
    </Suspense>
  );
}
