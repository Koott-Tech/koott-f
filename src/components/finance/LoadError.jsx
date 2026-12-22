'use client';

import { Button } from '@/components/board/base/buttons/button';
import { cx } from '@/lib/board/cx';

/**
 * "The figures could not be loaded", in the red alert the finance pages already
 * use, with a way to try again. Shown in place of the figures, never beside ₹0.
 */
export default function LoadError({ message, onRetry, retrying = false, className }) {
  return (
    <div role="alert" className={cx('flex flex-wrap items-center justify-between gap-2 rounded-xl bg-notification-error-background px-3 py-2 text-body-regular text-notification-error-foreground', className)}>
      <span className="min-w-0">{message}</span>
      {onRetry && (
        <Button variant="secondary" size="small" onClick={onRetry} disabled={retrying}>Try again</Button>
      )}
    </div>
  );
}
