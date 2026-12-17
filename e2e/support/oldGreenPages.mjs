// Staff pages that still draw an old Koott green (story 9.1, requirement 5).
//
// checkPage() in smoke.mjs reads the computed colours of every visible element
// on each staff smoke page and fails on the old greens (OLD_GREENS). A page may
// skip that only while it is listed here, with the part that still draws the old
// green and the story that removes it (16.2 or 16.3). The list only shrinks:
//   - src/lib/__tests__/oldGreenPages.test.js fails if it grows past
//     OLD_GREEN_PAGES_MAX (lower that number with the list, never raise it);
//   - the probe still runs on a listed page and fails, "remove it from
//     OLD_GREEN_PAGES", once the page no longer draws an old green.
// An entry matches a smoke entry by path and role (role defaults to 'admin').

/** The old greens, as Chrome reports a computed colour. */
export const OLD_GREENS = {
  '#025545': [2, 85, 69],
  '#189E4F': [24, 158, 79],
  '#012F23': [1, 47, 35],
};

export const OLD_GREEN_PAGES = [];

/** The list's length today: it may go down, never up. */
export const OLD_GREEN_PAGES_MAX = 0;

/** The OLD_GREEN_PAGES entry for a smoke entry, if any. */
export const oldGreenEntry = (entry) =>
  OLD_GREEN_PAGES.find((p) => p.path === entry.path && (p.role || 'admin') === (entry.role || 'admin'));
