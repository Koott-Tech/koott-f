import { RouteSkeleton, AccountSkeleton } from '@/components/skeletons/Skeletons';

export default function Loading() {
  return <RouteSkeleton><AccountSkeleton /></RouteSkeleton>;
}
