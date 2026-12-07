# Therapist groups: what the old page had, and where it is now

Admin redesign S3.5. The old `src/app/admin/therapist-groups/page.js`
stacked three components: `TherapistGroupsManager` (groups and
membership), `ListingPatternEditor` (booking-page order) and
`TherapistGroupsReport` (group performance). `/admin/therapist-groups` and
`/hr/therapist-groups` (which shares it, and now loads BoardUI's sheet
itself) render `TherapistGroupsPage` from this folder.

**`/finance/groups` (and `/superadmin/finance/groups`) still render the old
`TherapistGroupsReport`**, unchanged, under the Finance layout. So
`src/components/admin/TherapistGroupsReport.jsx` must stay until Finance
moves to `GroupsReport` (it takes no admin calls: `financeApi` only).
`TherapistGroupsManager` and `ListingPatternEditor` are no longer rendered;
they stay until Phase 6.

URL keys: the members table's `q`, `group` (`<id>` or `none`), `status`
(active,inactive); the report's `dateFrom` / `dateTo` (this IST month by
default, as before).

Requests: the groups list, the listing pattern and the report, one each
on load (cached 30 s; the groups list is shared with the Therapists page).
After a change the old page reloaded all three every time; now the groups
list and the order reload after a group is added, renamed or deleted, and a
member move only marks the order preview and the report as out of date,
with a Refresh button on each (the report counts open slots for every
therapist, so it is the heaviest call).

**CSV export: not offered.** Neither `/api/therapist-groups/report` nor the
groups list has `?format=csv`; adding it is backend work, left out here.

## Groups

| Old page | Where it is now |
|---|---|
| Group rows: colour input, name input, member count, Save (when changed), Delete | Group **cards**: colour, name, member count (a click filters the members table to that group), **Edit** and **Delete**. |
| Save a renamed / recoloured group | **Edit** → form drawer (name, colour: the same eight colours plus any colour) → `PUT /admin/therapist-groups/:id`. |
| "Add group" row (next free "Group X" name and the next palette colour) | **New group** → form drawer, prefilled the same way → `POST /admin/therapist-groups`. |
| Delete with `window.confirm` ("its N therapists become ungrouped") | **Delete** → typed confirm (type the group's name; says how many become ungrouped) → `DELETE /admin/therapist-groups/:id`. |
| Migration notice when groups aren't set up | Same notice (the server's message); New group is off. |
| "No groups yet" | Empty state with **New group**. |
| Success / error line under the form | Toasts with the server's message; form errors stay in the form drawer. |

## Membership

| Old page | Where it is now |
|---|---|
| Therapists list with a group select each, search box | **Therapists** table: name, designation, status chip, and an inline **Group** select with **Undo** (8 s) → `PUT /admin/psychologists/:id/therapist-group`. Search (debounced into `?q=`). |
| "inactive" after the designation | **Status** chip and filter. |
| — | Filter panel: **Group** (or no group), **Status**. Keyboard shortcuts (j/k, Enter, /, e, ?). |

## Booking-page order

| Old page | Where it is now |
|---|---|
| Card list: group select, move up / down, remove; Add card (suggests the next group); "Repeat the pattern" checkbox; Save order | **Edit order** → form drawer with the same controls (Repeat is a switch) → `PUT /admin/therapist-listing-pattern`. |
| "What the page shows now" preview | Same, on the page, beside the current pattern. It refreshes after Save; after a member move it offers "Groups changed: refresh". |
| "(deleted group)" for a card whose group is gone | Same. |

## Group performance

| Old page | Where it is now |
|---|---|
| Date range picker (this month), Refresh | Date range in the section header (in the URL), **Refresh**. |
| Table: one row per group (with Ungrouped), click to show its therapists, a Total row | `AdminTable` (keyboard shortcuts off: the members table has them), click a group to show its therapists, and the **Total** row last. Sales, sessions, open slots and utilisation also show as **stat cards** above it. |
| Sales, payments, sessions, completed, booked, cancelled, no-show, open slots, utilisation | Same columns. |
| Migration notice | Same. |
