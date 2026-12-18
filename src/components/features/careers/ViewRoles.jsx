'use client';

/**
 * "View open roles" in the careers hero (story 6.3 requirement 3): scrolls to
 * the "Open roles" heading and moves focus to it (the heading has tabIndex -1).
 * Smooth unless the visitor asked for less motion.
 */
import { PillButton } from '@/components/sections/PillLink';
import { ROLES_HEADING_ID } from './JobsExplorer';

export function ViewRoles({ label }) {
  const go = () => {
    const heading = document.getElementById(ROLES_HEADING_ID);
    if (!heading) return;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    heading.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    heading.focus({ preventScroll: true });
  };
  return <PillButton size="lg" onPress={go}>{label}</PillButton>;
}

export default ViewRoles;
