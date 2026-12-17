import { Suspense } from 'react';
import TherapistOnboardingPage from '@/components/admin/therapistOnboarding/TherapistOnboardingPage';

// Shared with Admin - one page, not a copy (plans/Koott dashboards and tasks
// plan): the same page as /admin/therapist-onboarding (admin redesign
// Phase 5), with its links pointing at /hr. It reads the URL, hence
// Suspense; it wraps itself in its own BoardRoot.
export const metadata = { title: 'Therapist onboarding' };

export default function HrTherapistOnboardingPage() {
  return (
    <Suspense fallback={null}>
      <TherapistOnboardingPage base="/hr" />
    </Suspense>
  );
}
