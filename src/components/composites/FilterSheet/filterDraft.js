/**
 * The staged filter draft FilterSheet keeps (story 3.15, F3): plain functions,
 * so Home, the listing (4.1) and the tests share one meaning of "empty",
 * "changed" and "which pane opens".
 *
 * A selection is { [paneId]: string[] } (the values ticked in each pane); a
 * pane with nothing ticked may be missing or [].
 */

/** A copy with every pane's values de-duplicated and empty panes dropped. */
export function normaliseSelection(sel = {}) {
  const out = {};
  for (const [id, values] of Object.entries(sel || {})) {
    const list = Array.from(new Set(Array.isArray(values) ? values.map(String) : []));
    if (list.length) out[id] = list;
  }
  return out;
}

/** True when nothing is ticked in any pane. */
export const isEmptySelection = (sel) => Object.keys(normaliseSelection(sel)).length === 0;

/** How many values are ticked in one pane. */
export const countIn = (sel, paneId) => normaliseSelection(sel)[paneId]?.length || 0;

/** The panes whose ticked values differ between two selections (order ignored). */
export function changedPanes(a, b) {
  const x = normaliseSelection(a);
  const y = normaliseSelection(b);
  const ids = new Set([...Object.keys(x), ...Object.keys(y)]);
  return [...ids].filter((id) => {
    const p = new Set(x[id] || []);
    const q = y[id] || [];
    return p.size !== q.length || q.some((v) => !p.has(v));
  });
}

/** True when the two selections tick the same values. */
export const sameSelection = (a, b) => changedPanes(a, b).length === 0;

/** The selection with one value ticked or unticked under one key. */
export function toggleValue(sel, paneId, value, on) {
  const cur = new Set(normaliseSelection(sel)[paneId] || []);
  if (on) cur.add(String(value));
  else cur.delete(String(value));
  return normaliseSelection({ ...normaliseSelection(sel), [paneId]: [...cur] });
}

/**
 * The tab the sheet opens on: the one asked for (`want`), else the first with an
 * applied value, else the first. `tabs`: { id, keys }[] (filterConfig tabsOf).
 */
export function openingTab(tabs, applied, want = null) {
  const list = tabs || [];
  if (want && list.some((t) => t.id === want)) return want;
  const sel = normaliseSelection(applied);
  return (list.find((t) => t.keys.some((k) => sel[k]?.length)) || list[0])?.id || null;
}
