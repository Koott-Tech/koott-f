# Events: what the old page had, and where it is now

Admin redesign Phase 5. The old page was inline in
`src/app/admin/events/page.js` (a search box, a table, four modals). Two
routes used it, and both now render `EventsPage` from this folder; the old
code was replaced, not kept:

- `/admin/events`.
- `/marketing/event-registrations` (it re-exported the admin page). It now
  loads BoardUI's sheet itself and passes `registerTherapists={false}`:
  Marketing may call `/admin/event-registrations` (all four methods) and
  saved views (`/admin/views`), but not `/admin/psychologists` (admins
  only), so "Register a therapist" is hidden there. The old page tried that
  call on every visit and showed "Insufficient permissions" to Marketing.

**Data:** `GET /api/admin/event-registrations` (Admin, Operations,
Marketing):
- **The table** uses paged mode (`?page=&limit=50`, `useInfiniteList`), with
  `event`, `status` and `q` sent to the server, so the CSV matches.
- **The grouped answer** (no `page`) is loaded once, kept 30 s
  (`useCachedLoad`), for the Event filter, the "By event" counts, the
  forms' event lists, and a drawer opened on a registration that isn't on
  the pages loaded. It lists every event page, even ones with no sign-ups.
- The old page loaded the grouped answer and then `GET /admin/psychologists`
  on every visit. The therapist list now loads only when "Register a
  therapist" opens (shared 5-minute cache with Bookings, no retries).

| Old page | Now |
|---|---|
| Search (name, email, event title or slug), in the browser | Search box, sent to the server as `q` (name, email or event **slug**; the server doesn't match the title). Debounced, in the URL |
| Count chip "N registrations" | Table footer "Showing 50 of N"; the "By event" card has totals |
| — | **Filters** (new): Event, Attendance, in the URL; saved views (`page=events`). "By event" rows also set the Event filter |
| Table: name, email, event + slug, registered, attendance, ⋮ | `AdminTable`: name + email, event + slug, registered, attendance chip |
| Attendance button: "Mark Attended" ↔ "Attended" toggle | **Mark attended**: row button, ⋮ and the drawer; runs at once with **Undo** (`useUndoable`; the inverse is the same `PUT` with the old status). **Mark not attended**: ⋮ and the drawer ⋮, no Undo (see below) |
| ⋮ View → modal | Row click, ⋮ Details → drawer `?registration=<id>` (`?open=` maps to it): contact (email, phone, WhatsApp links), event, slug, registered, join link, attendance |
| ⋮ Edit → modal (name, email, code, phone, event) | ⋮ Edit, drawer Edit → form drawer with the same fields; same body (`event_title` from the event list); errors next to fields |
| ⋮ Delete → confirm modal | ⋮ Delete…, drawer ⋮ Delete… → typed confirm (type the name, or the email if there is no name) |
| "Add Therapist" → modal (event + therapist) | **Register a therapist** → form drawer; same body. It notes the confirmation email the server sends |
| Success / error banners | Toasts; form errors stay in the form |

**Risky actions:**
- Marking attended the first time makes the server email the certificate
  (when the event page has one). Undo puts the status back; it can't
  recall the email, and the Undo toast says so.
- "Mark not attended" has no Undo on purpose: setting "attended" again
  would email a second certificate.
- Rows whose attendance is empty (older rows) show "Not marked" but don't
  match the "Not marked" filter (`status=pending` on the server).
