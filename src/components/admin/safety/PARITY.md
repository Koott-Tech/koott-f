# Safety alerts: what the old page had, and where it is now

Admin redesign Phase 5. The old page was
`src/components/safety/SafetyAdminPage.jsx` (a clinical lead card and a list
of alert cards). Only `/admin/safety` used it; that route now renders
`SafetyPage` from this folder. The old file was removed in Phase 6.

**Data:** `GET /api/safety/alerts` in paged mode (`?page=`, `limit` 50;
koott-b `a682fbe`), newest first, more on scroll (`useInfiniteList`).
`status` goes to the server, so the table, its count and the CSV match.
The clinical lead is `GET /api/safety/lead` (one request, kept 30 s;
Refresh and a save ask again). No polling. The old page loaded the newest
200 alerts in one request.

A drawer opened on an alert that isn't on the pages loaded so far (a link,
`?open=`) asks once for the newest 200 (unpaged, kept 30 s) and finds it
there; there is no get-one endpoint.

**Who may do what** (koott-b `controllers/hrExtrasController.js`): any
staff member may call the list, but only admins and the clinical lead see
every alert and may act (`canAct`); anyone else sees only the alerts they
raised. `canAct` comes with each page. Without it the page is read-only: no
Acknowledge or Close anywhere, a "Read-only" note above the table and in
the drawer, and no Change on the clinical lead card (saving the lead is
admins only, and every admin has `canAct`).

**URL keys:** filter `status`; drawer `alert=<id>` (`?open=<id>` becomes
`?alert=`).

**CSV:** `exportUrl` = `/safety/alerts?<status>` (`adminApi.downloadCsv`
adds `format=csv`; the server ignores page/limit for the export and
applies the same role gate).

## Page

| Old page | Where it is now |
|---|---|
| Heading "Safety alerts" | Same, with a one-line description. |
| Clinical lead card: "Alerts are emailed to X and backup", or "Not set — alerts go only to the Koott admin address…" | Same card (**Clinical lead**), also showing the WhatsApp number when set. |
| Lead picker, backup email, WhatsApp mobile, Save → `PUT /safety/lead`; "Clinical lead saved." | **Change** (or **Pick the clinical lead** when unset) → form drawer: Clinical lead (people search, `GET /api/tasks/people`), Backup email (checked), Lead's mobile for WhatsApp → same call and body; toast "Clinical lead saved." Empty optional fields clear them, as before. |
| Alert cards: raised by · client ref, status pill, time · "reach them on", summary, closing note | `AdminTable`: Raised, Raised by (+ client ref), Concern (two lines + "Reach them on"), Status chip. Rows open the drawer, which has the full concern, details (raised by, raised, reach them on, client, acknowledged, closed) and the closing note. Keyboard shortcuts (j/k, Enter, ?). "Showing 50 of N". |
| "Loading…" / error line | Skeleton rows / the table's error with Retry; toasts for failed actions. |
| "No safety alerts." | Same, or "No alerts match these filters." with **Clear filters**. |
| — | **Refresh** (alerts and lead), **Export CSV**, filter panel, saved views (page key `safety`). |

## Filters

| Old page | Where it is now |
|---|---|
| None | Filter panel **Status** select (Open, Acknowledged, Closed; "Any status"); sent to the server. |

## Actions

| Old page | Where it is now |
|---|---|
| **Acknowledge** (open alerts, `canAct`) → `PATCH { status: 'acknowledged' }` | **Acknowledge**: the row's primary action, the ⋮ menu and the drawer's primary action. One click, as before; toast. The server tells the person who raised it. |
| **Close** (open or acknowledged, `canAct`) → browser prompt "Closing note (what was done)" → `PATCH { status: 'closed', note }` | **Close alert…** (⋮ menu, drawer) → form drawer with an optional **Closing note** (max 1,000, as the server keeps) → same call. Cancel now really cancels: the old prompt's Cancel still closed the alert, with no note. |
| — | **No Undo.** The server moves status forward only (open → acknowledged → closed) and refuses `open` or reopening a closed alert, so the same update call can't put the old status back. Closing isn't a typed confirm (the old page had none); the form drawer is the one step before it. A 409 (someone else changed it) shows the server's message. |
