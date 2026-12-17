# Calendar sync: what the old page had, and where it is now

Admin redesign S3.5. `/admin/calendar` rendered the HR component
`src/components/hr/CalendarSyncPage.jsx`. It now renders
`CalendarSyncPage` from this folder (kit, BoardUI, own BoardRoot).

**Both URLs render this page** (story 9.2, Phase 0 merge U3):
`/admin/calendar` and `/hr/calendar`. The old HR component
(`components/hr/CalendarSyncPage.jsx`) is deleted. Both use the same data
(`GET /api/people`) and the same task (`POST /api/tasks`). The shared rules
(who is listed, the order, the task body) live in `calendarFormat.js`.
Therapist links are built with `useDashBase` (`src/lib/dashBase.js`), so
HR goes to `/hr/therapists?therapist=<id>` and admins to
`/admin/therapists?therapist=<id>`.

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
| — | A row click, or **Open therapist** in the ⋮ menu, opens `<dashboard>/therapists?therapist=<id>` (`/admin` or `/hr`). |
| "No active therapists." | Empty state. When filters are on, it says "No therapists match." and offers Clear filters. |
