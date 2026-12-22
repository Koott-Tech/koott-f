/**
 * Every row of a paged finance list (story 5.5, criterion 3).
 *
 *   const rows = await loadAllPages((page, limit) => financeApi.getSessions({ page, limit }),
 *     { rowsOf: (data) => data.sessions, limit: 500 });
 *
 * Asks page after page through `pagination.totalPages`. A page that fails, or an
 * answer that holds fewer rows than it says there are, throws: the caller shows
 * an error, never a shorter list or a lower total. A row that moved to a later
 * page meanwhile is kept once.
 */
export async function loadAllPages(getPage, { rowsOf, limit = 500 }) {
  const rows = [];
  let page = 1;
  let totalPages = 1;
  let total = null;
  do {
    const res = await getPage(page, limit);
    const got = rowsOf(res?.data || {});
    if (res?.success !== true || !Array.isArray(got)) {
      throw new Error(res?.message || 'The list could not be loaded.');
    }
    rows.push(...got);
    const p = res.data.pagination || {};
    total = Number.isFinite(Number(p.total)) && p.total != null ? Number(p.total) : null;
    totalPages = Number(p.totalPages) || (total != null ? Math.ceil(total / (Number(p.limit) || limit)) : 1);
    page += 1;
  } while (page <= totalPages);

  if (total != null && rows.length < total) {
    throw new Error(`Only ${rows.length} of ${total} rows could be loaded.`);
  }
  const seen = new Set();
  return rows.filter((row) => {
    if (row?.id == null) return true;
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}
