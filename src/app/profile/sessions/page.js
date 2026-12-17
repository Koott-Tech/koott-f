'use client';

/**
 * /profile/sessions — the client's sessions, the "My sessions" screen
 * (components/features/account/MySessions.jsx, story 3.6: shared parts and the
 * 12 Dec design; it replaced sessions2/Sessions2.jsx).
 *
 * Reschedule and cancel open the change sheet on the session (story 5.2). The old
 * /dashboard (ClientDashboard) answers one 308 here (next.config.mjs), and its
 * ?preview fixtures went with it.
 *
 * The page this replaced (legacy-page.jsx) was removed once the 2.0 screens covered
 * it; it is in git history.
 */

import { Suspense } from 'react';
import MySessions from '@/components/features/account/MySessions';

export default function SessionsPage() {
  return (
    <Suspense fallback={null}>
      <MySessions />
    </Suspense>
  );
}
