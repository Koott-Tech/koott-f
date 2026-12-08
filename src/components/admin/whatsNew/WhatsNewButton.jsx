'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { RiSparkling2Line } from '@remixicon/react';
import { cx } from '@/lib/board/cx';
import { hasSeenWhatsNew, subscribeSeen } from '../tour/tours';

export const WHATS_NEW_HREF = '/admin/whats-new';

/**
 * WhatsNewButton: the top bar's "What's new" link to the guide and tours.
 * Always in the accent colour so it stands out; a dot shows until this
 * version of the guide has been opened (or a tour run). Icon only on phones.
 */
export default function WhatsNewButton() {
  const seen = useSyncExternalStore(subscribeSeen, hasSeenWhatsNew, () => true);
  return (
    <Link
      href={WHATS_NEW_HREF}
      data-tour="whats-new"
      aria-label={seen ? 'What’s new' : 'What’s new (unread)'}
      className={cx(
        'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-2lg border border-accent-200 bg-accent-50 px-2 text-body-2-medium text-accent-700',
        'transition-colors duration-150 ease hover:bg-accent-100 sm:px-3',
        'outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
      )}
    >
      <RiSparkling2Line className="size-4 shrink-0" aria-hidden />
      <span className="hidden sm:inline">What’s new</span>
      {seen ? null : (
        <span aria-hidden className="absolute -right-1 -top-1 flex size-2.5">
          <span className="absolute inline-flex size-full rounded-full bg-accent-500 opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2.5 rounded-full bg-accent-500" />
        </span>
      )}
    </Link>
  );
}
