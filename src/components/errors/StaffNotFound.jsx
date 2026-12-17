'use client';

/**
 * The staff not-found block (story 16.1, requirement 6; Decision 2026-12-11): what
 * an unknown address, or a notFound() from a staff page, shows inside its portal's
 * shell (each portal's not-found.js), or on its own under /tasks, which has no
 * shell. The public 404 (src/app/not-found.jsx) stays the site's own.
 *
 * BoardUI parts only (BoardRoot, ButtonLink, the kit's type and colour tokens), so
 * it looks like the staff screens around it. The words are the public 404's
 * without "Oops!", and one button to the person's own dashboard (homeFor: their
 * dashboardFor, superadmins straight to /admin), or home while the role is unknown.
 */
import { useEffect } from 'react';
import { notFound } from 'next/navigation';
import BoardRoot from '@/components/admin/BoardRoot';
import { ButtonLink } from '@/components/board/base/buttons/button';
import { useAuth } from '@/contexts/AuthContext';
import { homeFor } from '@/lib/admin/nav';
import { cx } from '@/lib/board/cx';

export const STAFF_NOT_FOUND_TITLE = 'Page not found';
export const STAFF_NOT_FOUND_TEXT = "We couldn't find the page you were looking for. It might have been moved or deleted.";
export const STAFF_NOT_FOUND_BUTTON = 'Back to dashboard';

/**
 * A 404 answered from a notFound() thrown while the server renders reaches the
 * browser as an empty document, which the browser then draws from the page data.
 * The root layout's head script (which switches the preloader and the splash off
 * on every page but Home: html.no-loader and html.splash-done, body.loaded) never
 * runs in that document, so the white #initial-loader and #koott-splash would stay
 * over the screen. This does what that script does for a page that is not Home.
 */
export function useReleaseInitialLoader(active = true) {
  useEffect(() => {
    if (!active) return;
    document.documentElement.classList.add('no-loader', 'splash-done');
    document.body.classList.add('loaded');
  }, [active]);
}

/**
 * Calls notFound() while the server renders, and nothing in the browser. AdminShell
 * draws it on a portal's catch-all address: the page itself waits for sign-in, so
 * without this the server would answer 200. In the browser the catch-all page's
 * own notFound() shows the portal's not-found screen inside the shell.
 */
export function NotFoundOnServer() {
  if (typeof window === 'undefined') notFound();
  return null;
}

/** standalone: drawn on its own (/tasks), so it fills the screen. */
export default function StaffNotFound({ standalone = false }) {
  useReleaseInitialLoader();
  const { user } = useAuth();
  const role = user?.role;
  const href = role ? homeFor(role) : '/';
  const Heading = standalone ? 'h1' : 'h2';
  return (
    <BoardRoot
      toaster={false}
      data-staff-not-found=""
      className={cx(
        'flex flex-col items-center justify-center gap-3 px-4 py-16 text-center',
        standalone ? 'min-h-screen bg-background-primary-default text-text-primary' : 'min-h-[60vh]',
      )}
    >
      {/* In the shell the top bar holds the page's h1. */}
      <Heading className="text-title-1-semibold text-text-primary">{STAFF_NOT_FOUND_TITLE}</Heading>
      <p className="max-w-md text-body-regular text-text-secondary">{STAFF_NOT_FOUND_TEXT}</p>
      <ButtonLink href={href} variant="primary" className="mt-3">
        {STAFF_NOT_FOUND_BUTTON}
      </ButtonLink>
    </BoardRoot>
  );
}
