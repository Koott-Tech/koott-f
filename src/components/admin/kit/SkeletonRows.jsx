'use client';

import { Skeleton } from '@/components/board/base/skeleton/skeleton';

const WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5', 'w-3/5'];

// Placeholder <tr>s for a table that is loading. Render inside <tbody>, and
// mark the table aria-busy while they show.
export default function SkeletonRows({ columns = 4, rows = 5, rowClassName = 'h-12' }) {
  return Array.from({ length: rows }, (_, r) => (
    <tr key={r} aria-hidden className={`border-b border-border-table ${rowClassName}`}>
      {Array.from({ length: columns }, (_, c) => (
        <td key={c} className="px-3 py-2">
          <Skeleton shape="text" className={`block h-3.5 ${WIDTHS[(r + c) % WIDTHS.length]}`} />
        </td>
      ))}
    </tr>
  ));
}
