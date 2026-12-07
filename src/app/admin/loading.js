import { Skeleton } from '@/components/board/base/skeleton/skeleton';

/** Route loading inside the admin shell (S1.8): a content skeleton, not a spinner. */
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-6 p-6">
      <Skeleton shape="text" className="h-7 w-56" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
