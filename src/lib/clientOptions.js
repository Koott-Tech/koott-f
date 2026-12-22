/**
 * The client picker of the finance edit window (story 5.5, criterion 9).
 * `GET /finance/clients?search=` sends at most 50 matches, so the session's own
 * client and the one just picked are often not among them: they are kept here.
 */

/** One row of any client source (finance clients, admin users, a session's own client). */
export function clientOption(raw) {
  if (!raw) return null;
  const id = raw.profile?.id || raw.client_id || raw.id;
  if (!id) return null;
  const firstName = raw.profile?.first_name || raw.first_name || '';
  const lastName = raw.profile?.last_name || raw.last_name || '';
  const email = raw.email || raw.profile?.email || raw.user?.email || '';
  return {
    ...raw,
    id,
    client_id: id,
    email,
    display_name: firstName && lastName ? `${firstName} ${lastName}` : email || firstName || lastName || 'Unknown',
    searchText: `${firstName} ${lastName} ${email}`.toLowerCase(),
  };
}

/** The API's own rule: each of the first five words is somewhere in the name or the email. */
export function matchesClientSearch(option, search) {
  const words = String(search || '').trim().slice(0, 100).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5);
  return words.every((word) => option.searchText.includes(word));
}

/** The matches, with the clients that must stay on offer first when they are not among them. */
export function clientOptions(clients, search, keep = []) {
  const shown = clients.filter((c) => matchesClientSearch(c, search));
  const ids = new Set(shown.map((c) => c.id));
  const kept = [];
  keep.forEach((c) => {
    if (!c || ids.has(c.id)) return;
    ids.add(c.id);
    kept.push(c);
  });
  return [...kept, ...shown];
}
