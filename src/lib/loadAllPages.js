/**
 * Every row of a paged finance list (story 5.5, criterion 3).
 *
 *   const rows = await loadAllPages((page, limit) => financeApi.getSessions({ page, limit }),
 *     { rowsOf: (data) => data.sessions, limit: 500 });
 *
 * Asks page after page through `pagination.totalPages`. A page that fails throws: the caller
 * shows an error, never a shorter list or a lower total. A row that moved to a later page
 * meanwhile is kept once and counted once. When rows are missing, or the total changed on the way
 * (a row may have slipped between two pages), the list is read once more from the start; then it
 * throws too.
 */
async function readOnce(getPage, rowsOf, limit) {
  const rows = [];
  const seen = new Set();
  const totals = new Set();
  let page = 1;
  let totalPages = 1;
  let total = null;
  do {
    const res = await getPage(page, limit);
    const got = rowsOf(res?.data || {});
    if (res?.success !== true || !Array.isArray(got)) {
      throw new Error(res?.message || 'The list could not be loaded.');
    }
    got.forEach((row) => {
      if (row?.id != null && seen.has(row.id)) return;
      seen.add(row?.id);
      rows.push(row);
    });
    const p = res.data.pagination || {};
    total = Number.isFinite(Number(p.total)) && p.total != null ? Number(p.total) : null;
    totals.add(total);
    totalPages = Number(p.totalPages) || (total != null ? Math.ceil(total / (Number(p.limit) || limit)) : 1);
    page += 1;
  } while (page <= totalPages);
  return { rows, total, complete: total == null || (rows.length >= total && totals.size === 1) };
}

export async function loadAllPages(getPage, { rowsOf, limit = 500 }) {
  let read = await readOnce(getPage, rowsOf, limit);
  if (!read.complete) read = await readOnce(getPage, rowsOf, limit);
  if (read.complete) return read.rows;
  throw new Error(read.rows.length < read.total
    ? `Only ${read.rows.length} of ${read.total} rows could be loaded.`
    : 'The list kept changing while it was read. Please try again.');
}
