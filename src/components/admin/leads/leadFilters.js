// The Leads page's filters (admin redesign S3.4). Every filter key is a query
// parameter of GET /api/leads (koott-b leadsController.listLeads), kept in
// the page URL by useUrlFilters, so the board, the table, a saved view and
// the CSV export all name the same list.
//
// URL keys:
//   filters  stage (comma-separated), source, owner=me, due=1, q
//   view     view=table (board is the default), closed=1 (board: show the
//            Converted and Lost columns)
//   drawer   lead=<id>; open=<id> (Home, the inbox, ⌘K) becomes lead=<id>
import { CLOSED_STAGES, OPEN_STAGES, SOURCE_LABEL, STAGES, STAGE_VALUES } from './leadFormat';

/** useUrlFilters schema for the filters (these are what saved views store). */
export const SCHEMA = {
  stage: { type: 'multi', values: STAGE_VALUES },
  source: { type: 'single', values: Object.keys(SOURCE_LABEL) },
  // Mine and Follow-up due are checkboxes in the panel: one-value lists here,
  // sent to the server as owner=me and due=1.
  owner: { type: 'multi', values: ['me'] },
  due: { type: 'multi', values: ['1'] },
  q: { type: 'text' },
};

/** The page's view options: also in the URL, but not filters (not counted, not saved). */
export const VIEW_SCHEMA = {
  view: { type: 'single', values: ['board', 'table'], default: 'board', count: false },
  closed: { type: 'single', values: ['1'], count: false },
};

/** FilterPanel config. counts: the list's { bySource } totals, shown beside each source. */
export function filterConfig({ counts } = {}) {
  const bySource = counts?.bySource || {};
  return [
    { key: 'stage', label: 'Stage', type: 'checkboxes', options: STAGES.map((s) => ({ value: s.value, label: s.label })) },
    {
      key: 'source',
      label: 'Source',
      type: 'select',
      placeholder: 'All sources',
      options: Object.entries(SOURCE_LABEL).map(([value, label]) => ({
        value,
        label: bySource[value] ? `${label} (${bySource[value]})` : label,
      })),
    },
    { key: 'owner', label: 'Owner', type: 'checkboxes', options: [{ value: 'me', label: 'Mine' }] },
    { key: 'due', label: 'Follow-up', type: 'checkboxes', options: [{ value: '1', label: 'Follow-up due' }] },
  ];
}

/**
 * The URL filters (useUrlFilters' flat params) → GET /api/leads params, all
 * strings (stage comma-joined). Used by the table, the board and the CSV export.
 */
export function toApiParams(params) {
  const p = params || {};
  const out = {};
  const stage = Array.isArray(p.stage) ? p.stage.filter((s) => STAGE_VALUES.includes(s)) : [];
  if (stage.length) out.stage = stage.join(',');
  if (p.source) out.source = String(p.source);
  if ((Array.isArray(p.owner) ? p.owner : [p.owner]).includes('me')) out.owner = 'me';
  if ((Array.isArray(p.due) ? p.due : [p.due]).map(String).includes('1')) out.due = '1';
  const q = String(p.q ?? '').trim();
  if (q) out.q = q;
  return out;
}

/**
 * The board's columns: the stages picked in the filter, in pipeline order;
 * with none picked, the open stages, plus Converted and Lost when
 * `showClosed`.
 */
export function boardStages(params, showClosed = false) {
  const picked = Array.isArray(params?.stage) ? params.stage : [];
  if (picked.length) return STAGE_VALUES.filter((s) => picked.includes(s));
  return showClosed ? [...STAGE_VALUES] : [...OPEN_STAGES];
}

/**
 * GET /api/leads params for the board: the filters, and its columns as the
 * stage list, so closed leads (most of them, over time) don't take the
 * server's newest-1,000 window when their columns are hidden.
 */
export function boardApiParams(params, showClosed = false) {
  const api = toApiParams(params);
  const stages = boardStages(params, showClosed);
  if (stages.length === STAGE_VALUES.length) delete api.stage;
  else api.stage = stages.join(',');
  return api;
}

/** Whether a closed stage can be dropped onto directly (it can't: see the drawer). */
export const needsDrawer = (stage) => CLOSED_STAGES.includes(stage);
