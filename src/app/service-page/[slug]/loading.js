import { RouteSkeleton, ProfileSkeleton } from '@/components/skeletons/Skeletons';

export default function Loading() {
  return <RouteSkeleton><div style={{ paddingTop: 63 }}><ProfileSkeleton /></div></RouteSkeleton>;
}
