import { RouteSkeleton } from '@/components/skeletons/Skeletons';
import { BookingRouteSkeleton } from '@/components/features/booking/BookingRouteSkeleton';

export default function Loading() {
  return <RouteSkeleton><BookingRouteSkeleton /></RouteSkeleton>;
}
