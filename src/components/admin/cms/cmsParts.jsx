'use client';

// Small parts shared by the CMS lists (admin redesign Phase 5): Blogs,
// Careers and Event pages. Each list keeps its own data module; these only
// render.
import { RiExternalLinkLine } from '@remixicon/react';
import { Chip } from '@/components/board/base/badges/chip';

export const muted = (text) => <span className="text-text-tertiary">{text}</span>;

/** Opens a public page (/blogs/<slug>, …) in a new tab. */
export function openOnSite(path) {
  if (path && typeof window !== 'undefined') window.open(path, '_blank', 'noopener,noreferrer');
}

/** A status chip from a list's statusOf(value) → { label, color }. */
export function StatusChip({ status }) {
  return (
    <Chip variant="caption" color={status.color}>
      {status.label}
    </Chip>
  );
}

/** The public path as a new-tab link; a row click under it doesn't open the drawer. */
export function SiteLink({ path }) {
  if (!path) return muted('—');
  return (
    <a
      href={path}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="inline-flex max-w-full items-center gap-1 rounded-sm text-text-secondary underline-offset-2 hover:text-text-primary hover:underline focus-visible:underline"
    >
      <span className="truncate">{path}</span>
      <RiExternalLinkLine className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** The drawer's two-column details list. rows: [[label, node]]. */
export function DetailList({ rows }) {
  return (
    <dl className="grid grid-cols-[7.5rem_1fr] gap-x-3 gap-y-2">
      {rows.map(([label, value]) => [
        <dt key={`${label}-t`} className="text-text-secondary">
          {label}
        </dt>,
        <dd key={`${label}-d`} className="min-w-0 break-words">
          {value}
        </dd>,
      ])}
    </dl>
  );
}
