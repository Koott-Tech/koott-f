'use client';

/**
 * TherapistFilters (composites, D2.6; 31 Dec design, Figma section D 11077:16415): the
 * one therapist filter Home, the listing and /online-therapy draw.
 *
 * - The row: Filters (how many are on, and Clear), the therapist type, then Expertise,
 *   Language, Availability and Price. Each pill opens its own small menu (FilterMenu);
 *   "Filters" opens the sheet with everything (FilterSheet). Both read and write the one
 *   `applied` selection, so they always agree.
 * - Applying hands the page the new selection, sends one filter_applied per changed key
 *   (its labels, "Any" when cleared), and brings the first pill it turned on into view.
 * - Clear removes every filter at once and offers Undo for 5 seconds (UndoToast).
 *
 *   const panes = useMemo(() => buildFilterPanes(cards, vocab), [cards, vocab]);
 *   <TherapistFilters
 *     panes={panes}
 *     applied={applied}
 *     onApply={(next, changed) => …}        // the page keeps the selection (state, URL)
 *     count={(selection) => number}         // "Show N therapists", and who to drop when nobody fits
 *     getPortalContainer={() => skinRef.current}   // the overlays take the page's skin
 *     className={s.chipRow}                  // on the row (the page makes it sticky)
 *   />
 *
 * D11.5: `ref` gives `{ open(tab?) }`, so a page's own control (the folded band's round
 * FilterButton) opens the same sheet; `rowRef` reaches the row (the page folds it away).
 */

import { useCallback, useImperativeHandle, useRef, useState } from 'react';
import { UNSAFE_PortalProvider } from 'react-aria';
import { track } from '@/analytics';
import { FilterChipRow } from '@/components/composites/FilterChipRow';
import { FilterSheet } from '@/components/composites/FilterSheet';
import { changedPanes, normaliseSelection } from '@/components/composites/FilterSheet/filterDraft';
import { groupsInUse } from '@/lib/filters/selection';
import { ALL_TYPES } from '@/lib/filters/filterLook';
import { TYPE } from '@/lib/filters/therapistTypes';
import { chipToReveal, chipsFor, eventValue } from './filterConfig';
import { FilterMenu } from './FilterMenu';
import { UndoToast } from './UndoToast';

export function TherapistFilters({
  panes,
  applied = {},
  onApply,
  count = null,
  getPortalContainer = null,
  className,
  ref = null,
  rowRef = null,
}) {
  const [sheet, setSheet] = useState({ open: false, on: null, from: null });
  const [menu, setMenu] = useState({ open: false, id: null });
  const [undo, setUndo] = useState(null); // { applied, container } for 5 s after Clear
  const [reveal, setReveal] = useState(null);
  const pill = useRef(null);
  useImperativeHandle(ref, () => ({ open: (tab = null) => setSheet({ open: true, on: tab, from: null }) }), []);

  const apply = (next, changed) => {
    setUndo(null);
    if (!changed.length) return;
    onApply?.(next, changed);
    changed.forEach((id) => track('filter_applied', { filter: id, value: eventValue(next, id, panes) }));
    const chip = chipToReveal(changed, next);
    if (chip) setReveal({ id: chip.id });
  };
  const clear = () => {
    const before = normaliseSelection(applied);
    apply({}, Object.keys(before));
    setUndo({ applied: before, container: getPortalContainer?.() || null });
  };
  const closeUndo = useCallback(() => setUndo(null), []);

  const type = panes.find((p) => p.id === TYPE);
  const chosenType = type?.options.find((o) => o.value === applied[TYPE]?.[0]) || null;

  const overlays = (
    <>
      <FilterMenu
        id={menu.id}
        isOpen={menu.open}
        onOpenChange={(open) => setMenu((m) => ({ ...m, open }))}
        triggerRef={pill}
        panes={panes}
        applied={applied}
        onDone={(next) => {
          setMenu((m) => ({ ...m, open: false }));
          apply(next, changedPanes(applied, next));
        }}
        onSeeAll={(draft) => {
          setMenu((m) => ({ ...m, open: false }));
          setSheet({ open: true, on: menu.id, from: draft });
        }}
      />
      <FilterSheet
        isOpen={sheet.open}
        onOpenChange={(open) => setSheet((v) => ({ ...v, open }))}
        panes={panes}
        applied={applied}
        openOn={sheet.on}
        startFrom={sheet.from}
        count={count}
        onApply={apply}
      />
    </>
  );

  return (
    <>
      <FilterChipRow
        type={type ? { id: TYPE, option: chosenType || ALL_TYPES, on: Boolean(chosenType) } : null}
        chips={chipsFor(applied, panes)}
        count={groupsInUse(applied)}
        openId={menu.open ? menu.id : null}
        onFilters={() => setSheet({ open: true, on: null, from: null })}
        onOpen={(id, el) => {
          pill.current = el;
          setMenu({ open: true, id });
        }}
        onClear={clear}
        reveal={reveal}
        className={className}
        ref={rowRef}
      />
      {getPortalContainer
        ? <UNSAFE_PortalProvider getContainer={getPortalContainer}>{overlays}</UNSAFE_PortalProvider>
        : overlays}
      {undo ? (
        <UndoToast
          container={undo.container}
          onDone={closeUndo}
          onUndo={() => apply(undo.applied, changedPanes(applied, undo.applied))}
        />
      ) : null}
    </>
  );
}

export default TherapistFilters;
