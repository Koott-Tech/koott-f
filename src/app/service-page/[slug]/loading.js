import { RouteSkeleton } from '@/components/skeletons/Skeletons';
import ProfileSkeleton from '@/components/features/profile/ProfileSkeleton';

/* D11.10: the profile's own shape (features/profile/ProfileSkeleton), so the
   skeleton dissolves into the page with nothing moving. */
export default function Loading() {
  return <RouteSkeleton><ProfileSkeleton /></RouteSkeleton>;
}
