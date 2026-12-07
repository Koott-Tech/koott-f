import { Suspense } from 'react';
import SafetyPage from '@/components/admin/safety/SafetyPage';

// /admin/safety (admin redesign Phase 5). The page lives in
// src/components/admin/safety/: SafetyPage (clinical lead card, paged table,
// filter panel, saved views), the alert drawer (?alert=<id>) and the form
// drawers for Close alert and the clinical lead; PARITY.md there maps every
// action of the old page. It reads the URL (filters, ?alert=, ?open=), hence
// Suspense, and wraps itself in its own BoardRoot.
export const metadata = { title: 'Safety alerts' };

export default function AdminSafetyPage() {
  return (
    <Suspense fallback={null}>
      <SafetyPage />
    </Suspense>
  );
}
