# Teams: what the old page had, and where it is now

Admin redesign Phase 5. The old page was `src/components/hr/TeamsPage.jsx`
(cards, one modal). `/admin/teams` and `/hr/teams` (which shares it, and
loads BoardUI's sheet itself) now render `TeamsPage` from this folder. The
old file was removed in Phase 6.

**Data:** `GET /api/teams` (`teamsApi.list`) returns every team with its
members and lead (`{ teams }`, no paging, no server filters), so the table
gets the whole array and the filters run in the browser. One request per
visit, kept 30 s (`useCachedLoad`); Refresh asks again. Member changes
patch the list in place instead of reloading it (the old page reloaded
after each). The pickers use the Tasks people list (`usePeople`,
`GET /api/tasks/people`, once per visit), as before.

**Who may call what** (koott-b `routes/people.js`; admins and superadmins
pass every `allowRoles`): `GET /teams` HR, Operations, Finance, Marketing;
create, edit, delete and members HR. Saved views are open to HR.

**URL keys:** filters `q`, `kind` (`automatic`,`other`), `lead`
(`with`,`without`); drawer `team=<id>`; `?open=<id>` becomes `?team=`.

**CSV:** `exportUrl` = `/teams?<current query>` (`adminApi.downloadCsv`
adds `format=csv`). Needs koott-b's `?format=csv` on `GET /api/teams` (the
parallel koott-b work).

**History:** none. Teams write no audit rows, so the drawer has no
History section.

## Page

| Old page | Where it is now |
|---|---|
| Heading "Teams" | Same, with the old file's note on automatic tasks as the description. |
| Cards grid | `AdminTable`: Team + description, Lead, Members (count and the first names), "Gets automatic tasks" chip. Rows open the drawer. Keyboard shortcuts. |
| "Loading…" / error line | Skeleton rows / the table's error with Retry; a failed Refresh shows an alert. |
| — | Search (team, lead or member), filter panel (**Kind**, **Lead**) with saved views, **Refresh**, **Export CSV**, empty state with **New team**. |

## Actions

| Old page | Where it is now |
|---|---|
| "+ New team" → modal: name, description, lead (AssigneePicker) | **New team** → form drawer: name (required, error next to it), description, **Team lead** (type to search; "No lead" clears it) → `POST /teams`. The list reloads (the answer has no member names). |
| Edit (card) → same modal | **Edit** (row primary action, ⋮ menu, drawer header) → the same form drawer → `PATCH /teams/:id`. |
| Delete with `window.confirm` (not for Operations, HR, Marketing, Finance, Developers) | **Delete team…** (⋮ menu, drawer ⋮; still not for those five) → typed confirm (type the team's name) → `DELETE /teams/:id`. The server's refusal ("still has N open task(s)") shows as a toast. No Undo: the team's id and members can't be brought back. |
| "gets automatic tasks" label | Chip in the table and the drawer header. |
| "Lead: …" line | Drawer **Lead** section and the table's Lead column. |
| Members list with ✕ to remove | Drawer **Members**: each with **Remove** → `DELETE /teams/:id/members/:person`, at once, with **Undo** (15 s) that adds them back and, if they were the lead, makes them lead again. |
| "+ Add a member" picker under each card | Drawer **Add a member** (type to search; people already in the team are left out) → `POST /teams/:id/members`, at once, with **Undo** that removes them. |
| "lead" tag next to the lead's name | **Lead** chip next to their name; therapists get a **Therapist** chip. |
