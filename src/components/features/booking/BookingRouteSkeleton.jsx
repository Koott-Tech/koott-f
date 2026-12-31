import { Skeleton } from '@/components/primitives/Skeleton';
import { KindSkeleton } from './BookingSkeletons';
import b from './Booking.module.css';

/** /book/<slug> before its page is there (its loading.js): booking's frame, in grey. */
export function BookingRouteSkeleton() {
  return (
    <div className={b.page} data-k-skin="dec12">
      <div className={b.column}>
        <div className={b.barBones}><Skeleton shape="circle" size={40} /><Skeleton shape="circle" size={34} /></div>
        <div className={b.content}><KindSkeleton /></div>
      </div>
    </div>
  );
}

export default BookingRouteSkeleton;
