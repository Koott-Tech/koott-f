'use client';

/**
 * FilterChipRow (composites, story 3.15): the row of filter chips Home, the
 * listing (4.1) and the ad landing (3.10) draw over their therapist cards.
 * Figma "Home (WIP)" chip row 10213:7186.
 *
 *   <FilterChipRow
 *     chips={[{ id: 'expertise', label: 'Expertise', count: 2 }, { id: 'language', label: 'Language' }, …]}
 *     onOpen={(id) => …}        // a chip's id, or null for "Filters"
 *   />
 *
 * "Filters" (the settings icon, a squared chip), a 1×24 divider, then one pill
 * per chip with a down chevron. A chip whose `count` is above 0 takes the
 * active look (the brand border, the soft lime fill) and shows its count
 * inside ("Expertise · 2"); "Filters" turns green when any chip is active
 * (F4). The row scrolls sideways with no visible scrollbar. Every chip is a
 * button that opens a sheet (aria-haspopup="dialog"), so it is not the Chip
 * primitive (a toggle).
 *
 * Props: `chips` ({ id, label, count }[]), `onOpen(id | null)`, `filtersLabel`
 * ("Filters"), `showFilters` (true), `aria-label` ("Filters"), `className`.
 * Colours are roles: inside data-k-skin="dec12" the active border is lime.
 */

import clsx from 'clsx';
import styles from './FilterChipRow.module.css';

/** "Expertise · 2" when the chip has applied values, else its label. */
export const chipText = (label, count) => (count > 0 ? `${label} · ${count}` : label);

function SettingsGlyph() {
  return (
    <svg className={styles.icon} viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="M1.5 4h6m0 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0Zm-3 4h6m-6 0a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

function ChevronGlyph() {
  return (
    <svg className={styles.chevron} viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="m2.5 4.25 3.5 3.5 3.5-3.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

export function FilterChipRow({
  chips = [],
  onOpen,
  filtersLabel = 'Filters',
  showFilters = true,
  className,
  'aria-label': ariaLabel = 'Filters',
}) {
  const anyActive = chips.some((c) => c.count > 0);
  return (
    <div className={clsx(styles.row, className)} role="group" aria-label={ariaLabel} data-filter-chip-row="">
      <div className={styles.scroll}>
        {showFilters && (
          <>
            <button
              type="button"
              className={clsx(styles.chip, styles.filters, anyActive && styles.isActive)}
              aria-haspopup="dialog"
              data-active={anyActive ? '' : undefined}
              onClick={() => onOpen?.(null)}
            >
              <SettingsGlyph />
              <span>{filtersLabel}</span>
            </button>
            <i className={styles.divider} aria-hidden="true" />
          </>
        )}
        {chips.map((c) => {
          const on = c.count > 0;
          return (
            <button
              key={c.id}
              type="button"
              className={clsx(styles.chip, on && styles.isActive)}
              aria-haspopup="dialog"
              data-active={on ? '' : undefined}
              data-chip={c.id}
              onClick={() => onOpen?.(c.id)}
            >
              <span>{chipText(c.label, c.count)}</span>
              <ChevronGlyph />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default FilterChipRow;
