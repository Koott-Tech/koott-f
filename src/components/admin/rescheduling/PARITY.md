# Rescheduling: what the old page had, and where it is now

Admin redesign S3.6. `/admin/rescheduling` was a 625-line client page
(`src/app/admin/rescheduling/page.js`). It now renders `ReschedulingPage`
from this folder (kit, BoardUI, own BoardRoot).

**`/operations/rescheduling`** re-exported the admin page. It now renders the
same `ReschedulingPage` (the Operations layout loads `@/styles/board/admin.css`,
once: story 16.1, CM-21). Booking links follow the area: `/operations/bookings`
there.

URL keys:
- `status`: `pending`, `approved` (shown as "Processed") or `rejected`; sent
  to the server as `?status=`. No value means all requests.
- `type`: request type (comma-joined), filtered in the browser.
- `q`: client name, child name, phone, email or therapist (debounced),
  filtered in the browser.
- `request`: the open request's drawer (the notification id).
- `open`: from the inbox (`/admin/rescheduling?open=<id>`); it becomes
  `request`.
- `client`: the client drawer (from any client name).

Saved views: page key `rescheduling`.

Requests:
- One `GET /admin/reschedule-requests[?status=]` per status, cached 30 s.
  **Refresh** and every approve or decline ask again. **The old page polled
  every 30 s; the new one doesn't** (the admin rate limit is shared).
- A request opened by link that the current filter hides is looked up in the
  full list (`GET /admin/reschedule-requests`, cached).
- Approve: `PUT /admin/reschedule-requests/:id { action: 'approve', reason: '' }`.
- Decline: `PUT /admin/reschedule-requests/:id { action: 'reject', reason }`.
- Unchanged: reschedule requests are one notification per admin, and the list
  shows every admin's copy. Approving or declining marks only the handler's
  copy as read.

**CSV export: not offered.** `/admin/reschedule-requests` has no
`?format=csv`.

| Old page | Where it is now |
|---|---|
| Title "Rescheduling Requests" | Page header, with a line of help and **Refresh**. |
| Tabs: All Requests / Pending / Processed | **Status** in the filter panel (All requests, Pending, Processed, Rejected), in the URL. |
| Polling every 30 s | Removed. Refresh button; the list reloads after every action. |
| Error box | Same, as an alert. A failed first load shows the table's error state with Retry. |
| Spinner while loading | Table skeleton rows. |
| Columns: Client Name, Therapist, Old Date (+time), New Date (+time), Status (Pending / Processed) | Same columns. The client name opens the client drawer. Plus **Request type** and **Requested** (when). Status also shows Approved or Declined when the server says so. |
| Child name before the parent's name | Same. |
| Old / new dates parsed from the message, the old date falling back to the session | Same parsing (`rescheduleFormat.js`). |
| Pagination, 10 per page | One scrolling table (the endpoint returns the whole list). |
| "View" button → details modal | A row click, Enter, or **View** in the ⋮ menu opens the request drawer (`?request=<id>`). |
| Details: Client ID, Client, Schedule, Child, Age, Phone, Email | Drawer, **Client** section. The name opens the client drawer. |
| Details: Psychologist name, email, phone | Drawer, **Therapist** section. |
| Details: Session ID, Type (Free Assessment / Package / Individual), Request Type | Drawer, **Session** section, plus **Open the booking** (`/admin/bookings?booking=<session id>`). |
| Details: Client's Request Message (the reason, or "No reason provided by the client.") | Drawer, **Client's request message** section. |
| Details: Current Schedule / Requested Schedule | Drawer, **Schedule** section. |
| Details: "Requested: <date time>" | Drawer, Session section, **Requested**. |
| Approve (pending only) → "Are you sure…" confirm → approve, reload, toast | The row's primary action, the ⋮ menu, or the drawer's **Approve**: the same confirm (an alert dialog), call, reload and toast; the drawer closes. |
| Decline (pending only) → reason modal (optional) → reject, reload, toast | **Decline** in the drawer or the ⋮ menu opens a **form drawer** with the same optional reason; then the same call, reload and toast. |
| "Processing…" while a request is handled | Same label on the row's button, the drawer's Approve and the confirm. |
| Errors from approve / decline | A toast (approve; the confirm stays open) or the form's error line (decline; the form stays open). |
| Empty: "No Reschedule Requests" / "There are no pending reschedule requests at this time." | Empty state with the same sentences; with other filters, "No reschedule requests match these filters." and Clear filters. |
| — | Search, request-type filter, saved views, keyboard shortcuts (j/k, Enter, /, ?), **Open the booking** from the ⋮ menu. |
