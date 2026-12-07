'use client';

/**
 * The sidebar's badge counts, keyed by the nav items' countKey (see
 * COUNT_KEYS in ./nav.js): { tasksOpen: 3, leadsToCall: 12, ... }.
 *
 * S1.4 fills this in from GET /admin/nav-counts, refreshed every 60 seconds and
 * when the window regains focus. Until then it returns no counts, so every
 * badge renders nothing. AdminShell is the only caller and passes the result
 * to the nav as `counts`.
 */
const NO_COUNTS = Object.freeze({});

export function useNavCounts(_role) {
  return NO_COUNTS;
}
