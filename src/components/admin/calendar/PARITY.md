# Calendar sync: what the old page had, and where it is now

Admin redesign S3.5. `/admin/calendar` rendered the HR component
`src/components/hr/CalendarSyncPage.jsx`. It now renders
`CalendarSyncPage` from this folder (kit, BoardUI, own BoardRoot).

**`/hr/calendar` is unchanged**: it still renders
`components/hr/CalendarSyncPage.jsx` in the HR dashboard's style. Both use
the same data (`GET /api/people`) and the same task (`POST /api/tasks`).
The shared rules (who is listed, the order, the task body) live in
`calendarFormat.js`. The HR component can move to them when HR is
redesigned.

URL keys: `q` (name, email or job title; debounced) and `state`
(`needs_reconnect`, `not_connected`, `connected`, comma-joined).

Requests: one `GET /api/people` on load, cached 30 s. Refresh forces a
reload. There is no polling. Each "Ask to …" sends one `POST /api/tasks`.

**CSV export: not offered.** `/api/people` has no `?format=csv`.

| Old page | Where it is now |
|---|---|
| Header and intro text | Same text in the page header, plus **Refresh**. |
| Count pills per state | Three count buttons. A click filters the table to that state (`?state=`); a second click clears the filter. |
| Error line | Same, as an alert. A failed first load shows the table's error state with Retry. |
| "Loading…" | Table skeleton rows. |
| List of active psychologists, unconnected first, then by name | `AdminTable` in the same order: name, job title and email, plus a state chip. |
| — | Search (`?q=`). Keyboard shortcuts (j/k, Enter, /, ?). |
| "Ask to connect / reconnect" button → task (high, due in 2 days, links to Settings) | Same, as the row's primary action, with the same task body. It then shows a disabled **Task sent** and a toast. |
| "Task sent ✓" | Disabled **Task sent** button (this visit only, as before). |
| — | A row click, or **Open therapist** in the ⋮ menu, opens `/admin/therapists?therapist=<id>`. |
| "No active therapists." | Empty state. When filters are on, it says "No therapists match." and offers Clear filters. |
