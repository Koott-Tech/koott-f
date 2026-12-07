# Leads: what the old pipeline had, and where it is now

Admin redesign S3.4. The old `src/components/ops/LeadsPipeline.jsx` (289
lines: a five-stage board, a lead panel, an "Add a lead" modal) served both
`/admin/leads` and `/operations/leads`. Both routes now render `LeadsPage`
from this folder. The old file stays until Phase 6: no route renders it,
but `OpsToday` and the Marketing lead-sources report still import its
`SOURCE_LABEL` (Home's queue now takes it from `leadFormat.js`).

URL keys: `view` (`board` default, `table`), `closed=1` (board: Converted
and Lost columns), the filters `stage` (comma-separated), `source`,
`owner=me`, `due=1`, `q`, and the drawer `lead=<id>`. `open=<id>` (Home,
the inbox, ⌘K) becomes `lead=<id>`; task links already used `lead=`.

## Page

| Old pipeline | Where it is now |
|---|---|
| Board on laptops, one column per stage | **Board** view (default), restyled with theme tokens. Columns follow the Stage filter; with none picked, New / Contacted / Follow-up. |
| Drag a card to another column to move it | Same (HTML drag and drop). A move now shows an **Undo** toast (8 s); Undo PATCHes the previous stage back. |
| Dropping on Converted or Lost opened the panel | Same: it opens the lead drawer, with a hint (convert there, or pick a lost reason). |
| List grouped by stage on phones and tablets | Same, below 1024px (no dragging; the drawer changes the stage). |
| "Show converted & lost" checkbox | **Show converted & lost** switch on the board, kept in the URL as `closed=1`. Hidden when a Stage filter is set (the filter picks the columns). |
| Stage totals (five cards) | **All leads by stage** strip, from the server's totals. A click filters to that stage (again clears it). |
| — | **Table** view (`?view=table`): infinite scroll (50 a page, `page`/`limit`), inline stage edit with Undo, row menu, keyboard shortcuts (j/k, Enter, /, e, ?). |
| — | **Export CSV** in the table toolbar: the whole filtered list from `GET /api/leads?format=csv`. |
| — | **Saved views** at the top of the filter panel (`page=leads`); they store the filters, not the view. |
| Search box (name, phone, email; 250 ms) | Search field, debounced 400 ms into `?q=`. Same in both views. |
| Source select, with per-source totals | Filter panel → **Source** (totals beside each source). |
| "Mine" checkbox | Filter panel → **Owner: Mine** (`owner=me`). |
| "Follow-up due" checkbox | Filter panel → **Follow-up: Follow-up due** (`due=1`). |
| — | Filter panel → **Stage** checkboxes (the server's new `stage` filter). |
| Filters in local state (lost on reload) | In the URL: a link, back/forward and a reload keep them; both views read the same ones. |
| Polled the list every minute | No polling (shared admin rate limit). Lists are cached 30 s per query and dropped after any change. |
| Loading text / error line | Skeleton columns or table rows; an error with **Retry**. |
| Card: name, age, source, came-from chip, "Not contacted 2h+", "Follow-up due", owner | Same on the board card (BoardUI chips). In the table: Lead, Stage, Source, Came from, Owner, Next follow-up (with the warnings), Arrived. |
| `?lead=<id>` opened the panel (if in the list) | `?lead=<id>` opens the drawer. A lead not on screen is fetched by id (`GET /api/leads/:id`, one request, no retries); a 404 or a malformed id makes the drawer say the lead doesn't exist. |
| "+ Add lead" modal (name, phone, email, source, notes) | **Add lead** → a form drawer with the same fields. The new lead's drawer opens after saving. |

## Lead panel → lead drawer (`?lead=<id>`)

| Old panel | Where it is now |
|---|---|
| Name, source, arrived | Drawer title and subtitle; stage, warnings and owner as chips. |
| Call / WhatsApp / Email links, each logged (a New lead becomes Contacted) | **Contact** section: the same three links, logged the same way (`POST /leads/:id/contact`), then the last five contacts. |
| "+ Task" (TaskForm in a modal, linked to the lead) | ⋮ → **Add a task**: a form drawer over the lead drawer (task, for, deadline, priority, details), linked to the lead. |
| Came-from box | **Came from** section (same `CameFromBox`). |
| Stage chips (New, Contacted, Follow-up, Lost) | **Stage** section buttons. Each change has an **Undo** toast. Converted leads can't change stage (as on the server). |
| Lost reason select; Lost needs one | Same select under the stage buttons; Lost without one says "Pick why the lead was lost first." |
| Converted chip with the date | "Converted <date>" line in the Stage section. |
| Name, phone, email, notes fields + "Save details" | **Edit** → a form drawer (name, phone, email, next follow-up, notes). Only changed fields are sent. Details and notes show read-only in the drawer. |
| Owner picker (saves at once) | **Owner** section: a people search box; picking someone saves at once. |
| Next follow-up (datetime, saved on change) | In **Edit** (date and time, India time; clear the date for none). Shown under Details. |
| "Their message" | Details → **Their message**. |
| Contact log (last 5) | Contact section, same. |
| "Was booking with <therapist>" | Details → **Was booking with**. |
| "Convert to client" (browser confirm) | Header **Convert to client** (also **Converted…** beside the stage buttons) → a confirm dialog, then a toast saying whether a login was created or an existing client linked. |
| "Open the client timeline →" link | Details → **Client**: the client's name opens the client drawer (`?client=<id>`), which holds the timeline. |
| Saved / error lines | Toasts. |
| Opening a lead is logged (`POST /leads/:id/viewed`) | Same, once per open. |
| — | **History** section (admins; Operations see "History is visible to admins."). |
