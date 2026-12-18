import { Skeleton } from '@/components/board/base/skeleton/skeleton';
import { cx } from '@/lib/board/cx';

/**
 * What a lazily loaded staff chart shows in its box while recharts loads
 * (story 14.2, CH-15): BoardUI's skeleton at the chart's own height, so
 * nothing moves when the chart arrives. Pass the chart's height as a class
 * (`h-[220px]`) or in `style`.
 */
export function ChartSkeleton({ className, style }) {
  return <Skeleton className={cx('w-full', className)} style={style} />;
}
