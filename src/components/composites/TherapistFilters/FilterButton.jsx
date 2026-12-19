'use client';

/**
 * FilterButton (composites/TherapistFilters, D11.5): the round filter button
 * beside the search once the sticky band has folded (Figma 10707:13487, 48 x 48,
 * #f4f4f4, a 24 px slider icon). It opens the same filter sheet as the chips'
 * "Filters" (TherapistFilters' ref: `filtersRef.current.open()`). Like that chip,
 * its icon turns brand green while anything is applied.
 */

import clsx from 'clsx';
import s from './FilterButton.module.css';

export function FilterButton({ onPress, active = false, className, ...rest }) {
  return (
    <button
      type="button"
      className={clsx(s.button, active && s.isActive, className)}
      aria-label={active ? 'Filters, some applied' : 'Filters'}
      onClick={onPress}
      {...rest}
    >
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M3 8h12m0 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm-6 8h12M9 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" />
      </svg>
    </button>
  );
}

export default FilterButton;
