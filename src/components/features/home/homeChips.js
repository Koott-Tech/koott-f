/**
 * Home's filter chips and the filter sheet's panes (D2.3, F3; Figma 10647:11388).
 *
 * THE MAPPING, in one place: which pane each chip opens.
 *   Filters       the whole sheet (FilterChipRow's own first chip; onOpen(null))
 *   Concerns      the pane the sheet still calls "Expertise" (today's Expertise
 *                 list, F1); D5 renames that pane Concerns
 *   Expertise     the qualifications pane (Role / Degree, F2) that D5 adds; until
 *                 the sheet has it, the whole sheet opens
 *   Language      Languages
 *   Availability  Availability
 * Price has no chip on the new Home; it stays a pane in the sheet.
 *
 * When D5 lands: rename the sheet's labels in SHEET_PANES, add the
 * 'qualifications' pane there, and nothing here needs to change.
 */

/** The sheet's panes, in rail order: id (the filter key in `applied`) and rail label. */
export const SHEET_PANES = [
  { id: 'expertise', label: 'Expertise' },
  { id: 'language', label: 'Languages' },
  { id: 'availability', label: 'Availability' },
  { id: 'price', label: 'Price' },
];

/** The chips after "Filters", in Figma's order; `pane` is the pane each one opens. */
export const HOME_CHIPS = [
  { id: 'concerns', label: 'Concerns', pane: 'expertise' },
  { id: 'expertise', label: 'Expertise', pane: 'qualifications' },
  { id: 'language', label: 'Language', pane: 'language' },
  { id: 'availability', label: 'Availability', pane: 'availability' },
];

/**
 * The pane a chip opens: its mapped pane when the sheet has it, else null
 * (the whole sheet, as "Filters" opens it). Unknown chips open the whole sheet.
 */
export function paneForChip(chipId, paneIds = SHEET_PANES.map((p) => p.id)) {
  const chip = HOME_CHIPS.find((c) => c.id === chipId);
  if (!chip) return null;
  return paneIds.includes(chip.pane) ? chip.pane : null;
}

/** The search pill's hint (F3). */
export const SEARCH_HINT = 'Search for therapists… concerns… conditions…';
