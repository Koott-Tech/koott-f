# Access log: what the old page had, and where it is now

Admin redesign Phase 5. The old page was
`src/components/admin/AccessLogPage.jsx` (a search box, record-type pills
and a list). Only `/admin/access-log` used it; that route now renders
`AccessLogPage` from this folder. The old file was removed in Phase 6.

**Data:** `GET /api/leads/access-log` in paged mode (`?page=`, `limit` 50;
koott-b `a682fbe`), newest first, more on scroll (`useInfiniteList`).
`resource`, `who`, `record` and `from` go to the server, so the table, its
count and the CSV match. No polling; typing is debounced (300 ms). The old
page loaded the newest 300 in one request on every filter change.

A drawer opened on an entry that isn't on the pages loaded so far (a link,
`?open=`) asks once for the newest 300 (unpaged, kept 30 s) and finds it
there; there is no get-one endpoint.

**Who may call it:** admins only (`allowRoles()` in koott-b
`routes/leads.js`); the nav shows the page to admins only. Read-only.

**URL keys:** filters `resource`, `who`, `record`, `from` (a day,
`YYYY-MM-DD`; sent as the start of that day in India time,
`<day>T00:00:00+05:30`); drawer `entry=<id>` (`?open=<id>` becomes
`?entry=`); `client=<id>` for the client drawer.

**CSV:** `exportUrl` = `/leads/access-log?<resource, who, record, from>`
(`adminApi.downloadCsv` adds `format=csv`; the server ignores page/limit
for the export and applies the same admins-only gate).

## Page

| Old page | Where it is now |
|---|---|
| Heading "Access log" | Same, with a one-line description. |
| Rows: time, staff email (role), verb pill, record type + label | `AdminTable`: **When**, **Who** (name, email · role), **Action** (verb chip; for changes also "Status changed Upcoming → No-show"), **Record** (type + label). Rows open the entry drawer. Keyboard shortcuts (j/k, Enter, /, ?). "Showing 50 of N". |
| Record label as text | The label opens its record's drawer where one exists: clients open the client drawer in place (`ClientLink`, `?client=`); leads link to `/admin/leads?lead=<id>`; sessions to `/admin/bookings?booking=<id>`. Staff records and deleted leads stay text. |
| "Loading…" / error line | Skeleton rows / the table's error with Retry. |
| "Nothing logged yet." | Same, or "No entries match these filters." with **Clear filters**. |
| — | **Entry drawer** (`?entry=`): the change (field, from, to, through the kit's `formatHistoryEntry`; undos are marked), the record (type, linked label, id), who (name, email, role, when), and any other details (`via`, `undoable`, `revert_of`…). **Show every entry for this record** sets the Record ID and type filters. |
| — | **Refresh**, **Export CSV**, filter panel, saved views (page key `access-log`). |

## Filters

| Old page | Where it is now |
|---|---|
| "Filter by staff email" box (debounced, sent as `who`) | Table search **Staff email**, debounced, in the URL as `who`; `/` focuses it. |
| Pills: All, Clients, Leads, Sessions (`resource`) | Filter panel **Record type** select ("All records", Clients, Leads, Sessions, **Staff**: role changes the server already logs). |
| — | Filter panel **Record ID** (`record`, debounced). |
| — | Filter panel **Since** date (`from`), with Clear. |

## Actions

None: the page is read-only, as before.
