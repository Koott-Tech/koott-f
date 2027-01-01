'use client';

/**
 * FilterChipRow (composites; 31 Dec design, Figma "Filter row" 11071:15669, "Filters
 * pill" 11059:12234, "Therapist type pill" 11056:12153, "Filter chip" 11071:15668): the
 * same row on every list of therapists. It scrolls sideways.
 *
 *   <FilterChipRow
 *     type={{ id: 'type', option, on }}            // the therapist type pill; null leaves it out
 *     chips={[{ id: 'expertise', label: 'Expertise', text: 'Stress +1', on: true }, …]}
 *     count={2}                                    // filters on: "Filters (2) | Clear"
 *     openId="expertise"                           // the one whose menu is open
 *     onFilters={() => …} onOpen={(id, el) => …} onClear={() => …}
 *   />
 *
 * "Filters" opens the sheet. Once filters are on the pill turns green with their count
 * and Clear beside it, two buttons in one pill. Each other pill opens its own menu
 * (`el` is the button, for the menu to hang from) and, chosen, turns green and shows
 * the choice in place of its name.
 *
 * `reveal` { id }: a pill to scroll into view inside the row; each new object scrolls
 * once, the page does not move. `rowRef` reaches the row (the page folds it away).
 */

import clsx from 'clsx';
import { useEffect, useRef } from 'react';
import { KoottIcon } from '@/components/composites/FilterParts';
import { optionName } from '@/lib/filters/filterLook';
import styles from './FilterChipRow.module.css';

const PAD = 16;

function Sliders() {
  return (
    <svg className={styles.sliders} viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
      <path d="M3.33333 14V9.33333M3.33333 6.66667V2M8 14V8M8 5.33333V2M12.6667 14V10.6667M12.6667 8V2M1.33333 9.33333H5.33333M6 5.33333H10M10.6667 10.6667H14.6667" />
    </svg>
  );
}

function Chevron() {
  return (
    <svg className={styles.chevron} viewBox="0 0 15 15" width="15" height="15" aria-hidden="true" focusable="false">
      <path d="M3.75 5.625L7.5 9.375L11.25 5.625" />
    </svg>
  );
}

/** Scrolls one pill fully into the row's view, sideways only. */
export function scrollPillIntoRow(pill, row) {
  if (!pill || !row) return;
  const box = pill.getBoundingClientRect();
  const left = box.left - row.getBoundingClientRect().left + row.scrollLeft;
  const right = left + box.width;
  let to = row.scrollLeft;
  if (left - PAD < row.scrollLeft) to = left - PAD;
  else if (right + PAD > row.scrollLeft + row.clientWidth) to = right + PAD - row.clientWidth;
  to = Math.max(0, to);
  if (to !== row.scrollLeft) row.scrollTo({ left: to });
}

export function FilterChipRow({
  type = null,
  chips = [],
  count = 0,
  openId = null,
  onFilters,
  onOpen,
  onClear,
  className,
  'aria-label': ariaLabel = 'Filters',
  reveal = null,
  ref = null,
}) {
  const scrollRef = useRef(null);
  const filtersRef = useRef(null);

  useEffect(() => {
    const row = scrollRef.current;
    if (!reveal?.id || !row) return;
    scrollPillIntoRow(row.querySelector(`[data-chip="${CSS.escape(String(reveal.id))}"]`), row);
  }, [reveal]);

  const open = (id) => (e) => {
    const el = e.currentTarget;
    scrollPillIntoRow(el, scrollRef.current);
    onOpen?.(id, el);
  };
  const pill = (id, on) => ({
    type: 'button',
    'aria-haspopup': 'dialog',
    'aria-expanded': openId === id,
    'data-chip': id,
    'data-active': on ? '' : undefined,
    onClick: open(id),
  });

  return (
    <div className={clsx(styles.row, className)} ref={ref} role="group" aria-label={ariaLabel} data-filter-chip-row="">
      <div className={styles.scroll} ref={scrollRef}>
        <div className={clsx(styles.filters, count > 0 && styles.isOn)}>
          <button
            type="button"
            className={styles.filtersOpen}
            aria-haspopup="dialog"
            data-active={count > 0 ? '' : undefined}
            onClick={() => onFilters?.()}
            ref={filtersRef}
          >
            <Sliders />
            {count > 0 ? `Filters (${count})` : 'Filters'}
          </button>
          {count > 0 && (
            <button
              type="button"
              className={styles.clear}
              aria-label="Clear filters"
              onClick={() => {
                // This button goes away with the filters: focus stays in the pill.
                filtersRef.current?.focus({ preventScroll: true });
                onClear?.();
              }}
            >
              Clear
            </button>
          )}
        </div>
        {type && (
          <button
            {...pill(type.id, type.on)}
            aria-label={`Therapist type: ${[optionName(type.option), type.on ? type.option.sub : ''].filter(Boolean).join(' ')}`}
            className={clsx(styles.chip, styles.type, type.on && styles.isOn)}
          >
            <span className={styles.face}><KoottIcon src={type.option.icon} size={23} /></span>
            {type.on ? (
              <span className={styles.words}>
                <b>{optionName(type.option)}</b>
                <small>{type.option.sub}</small>
              </span>
            ) : <span>{optionName(type.option)}</span>}
            <Chevron />
          </button>
        )}
        {chips.map((c) => (
          <button
            key={c.id}
            {...pill(c.id, c.on)}
            aria-label={c.on ? `${c.label}: ${c.text}` : undefined}
            className={clsx(styles.chip, c.on && styles.isOn)}
          >
            <span>{c.text}</span>
            <Chevron />
          </button>
        ))}
      </div>
    </div>
  );
}

export default FilterChipRow;
