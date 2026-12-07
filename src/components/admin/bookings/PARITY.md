# Bookings page parity (admin redesign S3.1, part A)

Every action, filter and piece of information on the old
`src/app/admin/bookings/page.js` (1,869 lines, replaced in this change) and
where it lives now. `/operations/bookings` renders the same page.

Files: `BookingsPage.jsx` (table, filter panel, saved views), `BookingDrawer.jsx`,
`useBookingActions.js`, `BookingDialogs.jsx` (typed confirms),
`LegacyBookingModals.jsx` (the old modals, unchanged), `bookingFilters.js`,
`bookingFormat.js`.

## Page header

| Old | Now | |
|---|---|---|
| Title "Bookings Management" | "Bookings" heading, with the current status in the subtitle | ✅ |
| Count badge "N bookings · in selected range" | Table footer "Showing X of N bookings" (server total for the filters) | ✅ |
| Create Manual Booking button (`AdminManualBookingModal`) | **New booking** button; also `?new=1` (⌘K "New booking") | ✅ |
| Add record button (`AdminManualBookingModal recordOnly`) | **Add record** button | ✅ |

## Filters (all in the URL, all in saved views)

| Old | Now (URL key) | |
|---|---|---|
| Status tabs: All, Upcoming, Completed, No Show, Cancelled, On Hold, Pending, Rescheduled (Upcoming by default) | Filter panel **Status** (`status`). No key = Upcoming (sent as `status=booked`, which the server reads as booked + rescheduled); `status=all` sends none; `pending` = overdue open sessions, as before | ✅ |
| Source tabs: All sources, Website, Admin-created | **Source** (`source`: `website`, `admin_manual`) | ✅ |
| Session type ("platform") tabs: All, Individual, Couple, Package | **Platform** (`session_type`) | ✅ |
| Date range picker | **Date** (`dateFrom`, `dateTo`) | ✅ (default changed, see below) |
| Search by client name or email | Search field (`search`), debounced 400 ms; the server also matches a booking ID | ✅ |
| Packages view (`packagesList`, `getPackagesWithRemaining`; turned off in the old page by `showPackagesView = false`) | **View → Packages with sessions left** (`view=packages`): client, therapist, plan, progress, upcoming sessions, and **Book next session** on the row (or "Book from the client's package" for grouped ones) | ✅ restored |
| Orphans (`orphansData`) | Dead state in the old page: the "Check orphans" button, its modal and `getWixOrphans` were removed with Wix in `26807ce`, and koott-b has no orphans endpoint. Not rebuilt | ⚠️ nothing to keep; needs a backend endpoint if wanted |
| — | New: **Therapist** (`psychologist_id`), `client_id` (URL only, for links), sort (`sort`, `order`) | ➕ |

Differences, on purpose:

- **Date default.** The old page opened on the current IST month. The new
  one opens on any date: a cleared date range can't be told apart from "never
  set" in the URL, so a month default would come back on every reload. Pick a
  range in the panel, or save one as a view.
- **Order.** The old page asked the server for `created_at desc` and then
  re-sorted each 10-row page by session slot (nearest first on Upcoming). With
  infinite scroll that per-page sort would jump around, so the server sorts:
  "Newest bookings first" (default, as before), "Oldest bookings first",
  "Session date, earliest", "Session date, latest".
- **Paging.** 10 rows with page numbers → 50 rows at a time, more on scroll.

## Table

| Old column | Now | |
|---|---|---|
| Session: date and time | **Session** column | ✅ |
| Type chip (Free Assessment, Assessment, Couple Package (n/m), Couple, Package (n/m), Discovery, Individual) | Chip in the Session column (`sessionTypeChip`) | ✅ |
| Manual chip (`source = admin_manual`) | Chip in the Session column | ✅ |
| Razorpay / Bank / Free chip, with its tooltip | Chip in the Session column, same tooltip | ✅ |
| "Was: <date>" chip for rescheduled | Chip in the Session column | ✅ |
| Assessment title (assessment sessions) | Drawer → Details → Assessment | ✅ moved |
| Client: name, email, phone | **Client** column | ✅ |
| Therapist ("Free Assessment" for free assessments) | **Therapist** column | ✅ |
| Status with Transferred, Pending (overdue), No Show (client/therapist) | **Status** chip, same rules | ✅ |
| Price | **Price** column | ✅ |
| Created at (last change for rescheduled/transferred) | **Booked at** column, same rule | ✅ |
| Loading spinner / "No bookings found" | Skeleton rows / empty state with **Clear filters** | ✅ |

## Row actions (old ⋮ menu and icons)

Primary action on the row (D6): **Mark complete** for an overdue open
session, **Book next** for a completed package session. Everything else is in
⋮, and in the drawer (header buttons or its ⋮).

| Old | Now | Undo | |
|---|---|---|---|
| View Details (modal) | Row click, Enter, ⋮ **View details** → drawer | — | ✅ |
| View feedback icon (completed with feedback) | ⋮ **View feedback** → drawer, **Client feedback** section | — | ✅ |
| View Message (completed) | ⋮ **View message** → drawer, **Message to Operations** section (opening statement, operations note, attachments) | — | ✅ |
| Open Meet | ⋮ **Open Meet**; drawer header button; Meet link in Details | — | ✅ |
| Edit (`AdminEditSessionModal`) | ⋮ **Edit**; drawer ⋮ Edit; drawer Notes → **Edit notes** | Yes, when the edit changed only the status or only the therapist | ✅ |
| Book Next Session (`AdminBookNextPackageSessionModal`) | ⋮ **Book next session**; row primary; packages view | — | ✅ |
| Reschedule (`AdminRescheduleModal`) | ⋮ **Reschedule**; drawer header button | — (the server can't revert a date) | ✅ |
| Mark as Completed (`SessionCompletionModal`, fields optional) | ⋮ **Mark complete**; row primary when overdue; drawer primary | — (see below) | ✅ |
| Mark No Show (confirm, then client or therapist) | ⋮ **No-show: client didn't join** / **No-show: therapist didn't join**, done at once | Yes | ✅ |
| Transfer Therapist (`AdminTransferSessionModal`) | ⋮ **Transfer therapist** | No (emails, fees) | ✅ |
| On Hold (confirm: cancel without refund) | ⋮ **Put on hold (no refund)**, done at once | Yes (the server makes a new Meet link) | ✅ |
| Cancel & Refund (confirm) | ⋮ **Cancel + refund**, typed confirm (client's name) | No | ✅ |
| Delete (`ConfirmModal`) | ⋮ **Delete**, typed confirm (client's name); assessment sessions through their own endpoint, as before | No | ✅ |

The availability rules are the old menu's, unchanged (`allowedActions` in
`bookingFormat.js`).

**Mark complete has no Undo.** `POST /admin/sessions/:id/complete` records
the therapist's commission and doesn't log an undoable change, so
`revertSession` would refuse it. Undo for it needs koott-b work first.

## Session details modal → drawer Details

| Old field | Now | |
|---|---|---|
| Status, Client (child name first), Email, Phone, Therapist | Details | ✅ |
| Date, Time, Original Date (rescheduled) | Details | ✅ |
| Price, Received Through (Razorpay fee / Bank / Free) | Details | ✅ |
| Session Type (package label or Individual) | Details | ✅ |
| Booked at | Details | ✅ |
| Session ID (first 8 characters) | Details → Booking ID (in full) | ✅ |
| — | New: Source, Meet link, Notes (notes, summary, session notes, session summary), History | ➕ |

## Old modals: still used, from where

Rendered by `LegacyBookingModals.jsx`, outside the page's `BoardRoot`, opened
from `useBookingActions`. The drawer closes while one is open and comes back
after (both trap focus). A later part turns them into `FormDrawer`s.

| Modal | Opened by |
|---|---|
| `AdminManualBookingModal` | New booking button, `?new=1` |
| `AdminManualBookingModal recordOnly` | Add record button |
| `AdminRescheduleModal` | Reschedule |
| `AdminTransferSessionModal` | Transfer therapist |
| `AdminEditSessionModal` | Edit, Edit notes |
| `AdminBookNextPackageSessionModal` | Book next session (row, ⋮, packages view) |
| `SessionCompletionModal` | Mark complete |
| `ConfirmModal` | No longer used here: Delete uses `TypedConfirmModal` (D10) |

The old inline modals (details, feedback, therapist message, no-show
confirm, cancel & refund confirm, on-hold confirm) are gone: their content is
in the drawer, and their confirms are Undo toasts or typed confirms.

## Links into the page

| Link | Does |
|---|---|
| `?booking=<id>` | The open drawer (pushes one history entry; Back closes it) |
| `?open=<id>` (inbox, ⌘K) | Opens the drawer; becomes `?booking=<id>` |
| `?refund=<id>` (inbox refund requests) | The id is a refund request's: one `GET /refunds?status=open` finds its session (an id that isn't an open request is taken as a session id). Opens that booking's drawer and asks Cancel + refund; for a booking already cancelled it says so (the request waits for Operations under Refund requests). The server reuses an open request, so no duplicate is made |
| `?new=1` (⌘K) | Opens New booking |
