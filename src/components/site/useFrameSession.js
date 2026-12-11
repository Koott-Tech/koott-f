'use client';

/**
 * Who the site frame draws for (story 2.1, requirement 2; AD-5).
 *
 * The session is koott-b's httpOnly cookie; the frame never reads it. It reads
 * the signed-in user the AuthProvider keeps (contexts/AuthContext, story 10.2),
 * and only after hydration: in the server HTML, and in the render that hydrates
 * it, the frame is always the signed-out one, so a cached public page never
 * carries a name, an initial, a role or "My sessions".
 *
 *   { kind: 'signed-out' }
 *   { kind: 'client', name }
 *   { kind: 'staff', name, dashboard }     dashboard from dashboardFor(role)
 *
 * `preview` (the kit page) draws one of these without a sign-in. It is held
 * back until hydration too, so the kit behaves like a real page.
 */

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useOptionalAuth } from '@/contexts/AuthContext';
import { useHydrated } from '@/lib/useHydrated';
import { dashboardFor } from '@/lib/staffRoles';

export const SIGNED_OUT = Object.freeze({ kind: 'signed-out' });

/** The name the live header shows: profile first/last name, then the account's own fields. */
export function displayNameOf(user) {
  const p = user?.profile || {};
  return [p.first_name, p.last_name].filter(Boolean).join(' ').trim()
    || p.full_name || p.name || user?.name
    || [user?.first_name, user?.last_name].filter(Boolean).join(' ')
    || user?.email?.split('@')[0]
    || 'Account';
}

/** The frame's view of a user (null → signed out). */
export function frameSessionOf(user) {
  if (!user) return SIGNED_OUT;
  const name = displayNameOf(user);
  const dashboard = dashboardFor(user.role);
  return dashboard ? { kind: 'staff', name, dashboard } : { kind: 'client', name };
}

export function useFrameSession(preview) {
  const hydrated = useHydrated();
  const auth = useOptionalAuth();
  if (!hydrated) return SIGNED_OUT;
  if (preview) return preview;
  return frameSessionOf(auth?.user);
}

/**
 * Log out from the frame: koott-b ends the session (AuthContext logout, through
 * lib/api), then the visitor lands on Home. A preview does nothing.
 */
export function useFrameLogout(preview) {
  const auth = useOptionalAuth();
  const router = useRouter();
  return useCallback(async () => {
    if (preview || !auth) return;
    try { await auth.logout(); } catch (_) { /* already signed out */ }
    router.push('/');
  }, [preview, auth, router]);
}
