# People: what the old page had, and where it is now

Admin redesign Phase 5. The old page was `src/components/hr/PeoplePage.jsx`
(cards, two modals). `/admin/people` and `/hr` (which shares it, and loads
BoardUI's sheet itself) now render `PeoplePage` from this folder. The old
file was removed in Phase 6.

**Data:** `GET /api/people` (`peopleApi.list`) returns every person at once
(`{ people, teams, roles }`, no paging, no server filters), so the table
gets the whole array and the filters run in the browser. One request per
visit, kept 30 s (`useCachedLoad`); Refresh asks again. No polling.

**Who may call what** (koott-b `routes/people.js`; admins and superadmins
pass every `allowRoles`): `GET /people` HR, Finance; onboard, offboard,
reactivate HR; `PATCH /people/:type/:id` HR, Finance. Saved views
(`/admin/views`) are open to HR. History (`/leads/access-log`) is admins
only, so HR sees "History is visible to admins."

**URL keys:** filters `q`, `role` (comma list), `team` (`<id>` or `none`),
`status` (`active` by default, `offboarded`, `all`); drawer
`person=<key>` (`user:<id>` or `psychologist:<id>`); `?open=<id or key>`
becomes `?person=`.

**CSV:** `exportUrl` = `/people?<current query>` (`adminApi.downloadCsv`
adds `format=csv`). Needs koott-b's `?format=csv` on `GET /api/people`
(the parallel koott-b work).

## Page

| Old page | Where it is now |
|---|---|
| Heading "People" | Same, with a one-line description. |
| "Onboard a therapist" link (`/admin/therapists` or `/hr/therapists`) | Same link, header (`therapistsHref` prop from the route). |
| "+ Onboard a team member" | **Onboard a team member** (header) → form drawer. |
| Cards grid | `AdminTable`: Name + email, Role chip (or **Offboarded**), Job title, Teams, Started, Calendar chip (therapists). Rows open the drawer. Keyboard shortcuts (j/k, Enter, /, e, ?). |
| "Loading…" / error line | Skeleton rows / the table's error with Retry; a failed Refresh shows an alert above the table. |
| "Nobody matches." | Empty state with **Clear filters**. |
| — | **Refresh**, **Export CSV**, saved views. |

## Filters

| Old page | Where it is now |
|---|---|
| Search name, email or title | Search box (debounced into `?q=`; `/` focuses it). |
| Role select (All roles, Superadmin, the onboardable roles, Therapist) | Filter panel **Role** checkboxes (same list; now several at once). |
| Team select | Filter panel **Team** select, plus **No team**. |
| Active / Offboarded / All toggle (Active by default) | Filter panel **Status** select: Active (default), Offboarded, Everyone. |

## Actions

| Old page | Where it is now |
|---|---|
| Onboard modal: name, email, role, team, job title, start date, phone; role → dashboard note | **Onboard a team member** form drawer: same fields (start date is a date picker), same note, errors next to the fields → `POST /people/onboard`. |
| "Login created" panel: dashboard, temporary password shown once, "Onboard another", "Done" | **Login created** dialog: same text, the password with **Copy**, **Onboard another** (reopens the form), **Done**. The list reloads. |
| Edit (card button) modal: role (staff logins, not the superadmin), job title, start date, phone, team chips | **Edit** (row primary action, ⋮ menu, drawer header) → form drawer with the same fields → `PATCH /people/:type/:id`; the role is sent only when it changed. The row updates from the server's answer; History reloads. |
| Offboard with `window.confirm`, then `window.alert` "N open task(s) moved" | **Offboard…** (⋮ menu, drawer ⋮) → typed confirm (type their name) → `POST /people/:type/:id/offboard`; the toast says how many tasks moved and offers **Undo** for 15 s, which calls reactivate (the login comes back; moved tasks and the offboarding tasks stay, and the confirm says so). Hidden for the superadmin and for yourself, as before. |
| — (new, story 5.10) | **New password…** (⋮ menu, drawer ⋮) → a confirm → `POST /people/:type/:id/new-password` (HR) or `/admin/users/:id/new-password`, `/admin/psychologists/:id/new-password` (admins) → the password, shown once. For active people; hidden for yourself, for the superadmin unless you are the superadmin, and for an admin unless you are Admin. |
| Reactivate (offboarded cards) | **Reactivate** (⋮ menu, drawer ⋮) → `POST /people/:type/:id/reactivate`, at once, with a toast. No Undo: offboarding again creates tasks, so it isn't a clean inverse. |
| — | **Drawer** (`?person=`): details (email, role, job title, teams, start date, phone, calendar, account, offboarded, added), **Open in Therapists** for therapists, and **History** of role changes for staff logins (resource `staff`, as on Roles and access). |
