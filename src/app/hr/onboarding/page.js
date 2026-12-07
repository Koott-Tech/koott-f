import { Suspense } from 'react';
import TherapistOnboardingPage from '@/components/admin/therapistOnboarding/TherapistOnboardingPage';
// The HR layout doesn't load BoardUI's sheet, so this route does. It is safe
// on the rest of the site; see src/styles/board/koott-theme.css.
import '@/styles/board/admin.css';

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
