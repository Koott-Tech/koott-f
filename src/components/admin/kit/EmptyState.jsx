'use client';

import { Button } from '@/components/board/base/buttons/button';

// One sentence saying why the list is empty, and the next thing to do.
export default function EmptyState({ message, actionLabel, onAction, icon: Icon, className = '' }) {
  return (
    <div className={`flex flex-col items-center gap-3 px-4 py-10 text-center ${className}`.trim()}>
      {Icon ? <Icon className="size-6 text-text-secondary" aria-hidden /> : null}
      <p className="text-body-regular text-text-secondary">{message}</p>
      {actionLabel && onAction ? (
        <Button variant="secondary" size="small" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
