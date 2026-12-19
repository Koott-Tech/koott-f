'use client';

/**
 * TherapistFilters (composites, D2.6): the one therapist filter Home and the
 * listing (/book-malayali-psychologists) both draw: F3's chip row (Filters ·
 * Concerns · Expertise · Language · Availability) and the FilterSheet with the
 * same seven panes (./filterConfig), with the same behaviour on both pages:
 * - a chip opens its own pane, "Filters" the whole sheet;
 * - a chip shows its pane's count; "Filters" turns green when any pane is
 *   applied, chips or not (Approaches, Price, Mode);
 * - Apply hands the page the new selection, sends one filter_applied per
 *   changed pane (its labels, "Any" when cleared), and brings the first chip
 *   it turned on into view inside the row.
 *
 *   const panes = useMemo(() => buildFilterPanes(cards, vocab), [cards, vocab]);
 *   <TherapistFilters
 *     panes={panes}
 *     applied={applied}
 *     onApply={(next, changed) => …}        // the page keeps the selection (state, URL)
 *     getPortalContainer={() => skinRef.current}   // the sheet takes the page's skin
 *     className={s.chipRow}                  // on the chip row (the page makes it sticky)
 *   />
 *
 * D11.5: `ref` gives `{ open(paneId?) }`, so a page's own control (the folded
 * band's round FilterButton) opens the same sheet "Filters" does; `rowRef`
 * reaches the chip row itself (the page folds it away).
 *
 * The chip row is drawn where this is placed; the sheet is a modal and portals
 * into `getPortalContainer()` (react-aria's default when omitted), so the row can
 * sit inside a sticky or transformed band.
 */

import { useImperativeHandle, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { track } from '@/analytics';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet } from '@/components/composites/FilterSheet';
import { isEmptySelection } from '@/components/composites/FilterSheet/filterDraft';
import { SHEET_SEARCH_HINT, chipToReveal, chipsFor, eventValue, paneForChip } from './filterConfig';

export function TherapistFilters({
  panes,
  applied = {},
  onApply,
  getPortalContainer = null,
  className,
  searchPlaceholder = SHEET_SEARCH_HINT,
  ref = null,
  rowRef = null,
}) {
  const [sheet, setSheet] = useState({ open: false, on: null });
  useImperativeHandle(ref, () => ({ open: (paneId = null) => setSheet({ open: true, on: paneForChip(paneId) }) }), []);
  const [reveal, setReveal] = useState(null);

  const apply = (next, changed) => {
    onApply?.(next, changed);
    changed.forEach((id) => track('filter_applied', { filter: id, value: eventValue(next, id, panes) }));
    const chip = chipToReveal(changed, next);
    if (chip) setReveal({ id: chip.id });
  };

  const sheetEl = (
    <FilterSheet
      isOpen={sheet.open}
      onOpenChange={(open) => setSheet((v) => ({ ...v, open }))}
      panes={panes}
      applied={applied}
      openOn={sheet.on}
      onApply={apply}
      searchPlaceholder={searchPlaceholder}
    />
  );

  return (
    <>
      <FilterChipRow
        chips={chipsFor(applied)}
        onOpen={(id) => setSheet({ open: true, on: paneForChip(id) })}
        filtersActive={!isEmptySelection(applied)}
        reveal={reveal}
        className={className}
        ref={rowRef}
      />
      {getPortalContainer
        ? <UNSAFE_PortalProvider getContainer={getPortalContainer}>{sheetEl}</UNSAFE_PortalProvider>
        : sheetEl}
    </>
  );
}

export default TherapistFilters;
