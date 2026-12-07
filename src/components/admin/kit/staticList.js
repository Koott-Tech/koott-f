const noop = () => {};

/**
 * staticList({ rows, isLoading, hasLoaded, error, reload, setRows }): the
 * `list` AdminTable takes, for an endpoint that returns every row at once
 * (no paging). The footer shows the full count; there is never a next page.
 *
 *   const data = useCachedLoad('teams', 'all', () => teamsApi.list());
 *   const rows = useMemo(() => filterTeams(data.data?.teams, f.params), […]);
 *   <AdminTable list={staticList({ rows, isLoading: data.isLoading, hasLoaded: data.hasLoaded, error: data.error, reload: data.reload })} … />
 *
 * - The skeleton shows only before the first answer (hasLoaded false); a
 *   reload keeps the rows on screen.
 * - error shows only while there is nothing loaded yet; once rows are on
 *   screen the page reports a failed reload itself.
 * - setRows (optional) receives inline edits from select cells.
 */
export default function staticList({ rows, isLoading = false, hasLoaded = true, error = null, reload = noop, setRows = noop } = {}) {
  const list = Array.isArray(rows) ? rows : [];
  return {
    rows: list,
    total: list.length,
    isLoading: Boolean(isLoading) && !hasLoaded,
    isLoadingMore: false,
    error: hasLoaded ? null : error,
    hasMore: false,
    loadMore: noop,
    reload,
    setRows,
  };
}
