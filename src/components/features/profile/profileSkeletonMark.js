/**
 * D11.10: whether the profile is opening over its route skeleton (ProfileSkeleton,
 * app/service-page/[slug]/loading.js). The skeleton's Book bar has already slid
 * up, so the real one should take its place without sliding again.
 *
 * The skeleton marks itself while it is on screen and the moment it leaves; the
 * profile asks once, before its first paint (it replaces the skeleton in the
 * same commit, so "just left" means within the last moment).
 */

let shown = 0;
let leftAt = -Infinity;
const RECENT_MS = 1000;

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Called by the skeleton when it mounts; returns the call for when it unmounts. */
export function markSkeletonShown() {
  shown += 1;
  return () => {
    shown = Math.max(0, shown - 1);
    leftAt = now();
  };
}

/** True while the skeleton is up or if it left within the last second. */
export function skeletonJustShown() {
  return shown > 0 || now() - leftAt < RECENT_MS;
}
