// A client made by staff without a child holds a filler in `child_name`, because the column may not be
// empty. The same list as koott-b's (utils/sessionTitleFormatter.js), plus the old profile's "Update".
const FILLERS = new Set(['pending', 'not provided', 'n/a', 'na', 'none', 'null', 'undefined', '-', 'update']);

/** The child's name, or '' when the client has none or only a filler. */
export function childNameOf(client) {
  const name = String(client?.child_name ?? '').trim();
  return FILLERS.has(name.toLowerCase()) ? '' : name;
}
