# Bookings page parity (admin redesign S3.1, parts A and B)

Every action, filter and piece of information on the old
`src/app/admin/bookings/page.js` (1,869 lines, replaced in this change) and
where it lives now. `/operations/bookings` renders the same page.

Files: `BookingsPage.jsx` (table, filter panel, saved views), `BookingDrawer.jsx`,
`useBookingActions.js`, `BookingDialogs.jsx` (typed confirms),
`BookingForms.jsx` and `forms/` (the form drawers that replace the old
modals, part B), `bookingFilters.js`, `bookingFormat.js`.

## Page header

| Old | Now | |
|---|---|---|
| Title "Bookings Management" | "Bookings" heading, with the current status in the subtitle | ✅ |
| Count badge "N bookings · in selected range" | Table footer "Showing X of N bookings" (server total for the filters) | ✅ |
| Create Manual Booking button (`AdminManualBookingModal`) | **New booking** button (form drawer); also `?new=1` (⌘K "New booking") | ✅ |
| Add record button (`AdminManualBookingModal recordOnly`) | **Add record** button (form drawer) | ✅ |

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
| Manual chip (`source = admin_manual`) | Chip in the Session column, by `booked_by` (story 5.3): "Add record" for a record, "Manual" for a booking made by staff | ✅ |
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
session (admins and superadmins only, see below), **Book next** for a completed package session. Everything else is in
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
| Mark as Completed (`SessionCompletionModal`, fields optional) | ⋮ **Mark complete**; row primary when overdue; drawer primary. Admin and superadmin only | Yes (see below) | ✅ |
| Mark No Show (confirm, then client or therapist) | ⋮ **No-show: client didn't join** / **No-show: therapist didn't join**, done at once | Yes | ✅ |
| Transfer Therapist (`AdminTransferSessionModal`) | ⋮ **Transfer therapist** | No (emails, fees) | ✅ |
| On Hold (confirm: cancel without refund) | ⋮ **Put on hold (no refund)**, done at once | Yes (the server makes a new Meet link) | ✅ |
| Cancel & Refund (confirm) | ⋮ **Cancel + refund**, typed confirm (client's name) | No | ✅ |
| Delete (`ConfirmModal`) | ⋮ **Delete**, typed confirm (client's name); assessment sessions through their own endpoint, as before | No | ✅ |

The availability rules are the old menu's, unchanged (`allowedActions` in
`bookingFormat.js`).

**Mark complete has Undo** (koott-b 0f1936d). After the form saves, the
toast's Undo calls `revertSession(id, { field: 'status', to: <status before> })`,
same 60 s / newest-change rules as the others; the server also removes the
commission and the client's notification. Clear messages for its refusals:
`commission_paid` ("The therapist has already been paid for this session…")
and `slot_taken` ("Someone else has booked this slot since…"); other codes
show the server's message.

**Operations can't mark sessions complete** (user decision). On
`/operations/bookings` Mark complete is left out everywhere: the row's primary
action, ⋮, the drawer, and `markComplete` / `completeSession` refuse. Only
`admin` and `superadmin` (`isAdminRole`, from `useAuth()`'s role) get it. The
complete endpoint already answered 404 to Operations (koott-b treats only
admin/superadmin as admins), so nothing they could do is lost.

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
| — | New (story 7.3): ⋮ → **WhatsApp again: client / therapist**, for a session still to come. koott-b asks first; nothing goes out before the yes | ➕ |

## Old modals → form drawers (part B)

Each old modal is now a BoardUI `FormDrawer` in `forms/`, rendered by
`BookingForms.jsx` inside the page's `BoardRoot` and opened from
`useBookingActions` (`modal.kind`). Every field, rule and API call of the old
modal is kept. A form opened from the booking drawer opens over it; the
booking drawer stays open underneath and gets focus back after
(`useKeepDrawerFocus` in `FormDrawer`). The old modal files were removed in
Phase 6 (`AdminEditSessionModal` stays: `/finance/sessions` uses it);
`LegacyBookingModals.jsx` (part A's wrapper) is removed.

| Old modal | Form drawer | Opened by |
|---|---|---|
| `AdminManualBookingModal` | `ManualBookingForm` ("New booking") | New booking button, `?new=1` |
| `AdminManualBookingModal recordOnly` | `ManualBookingForm recordOnly` ("Add session record") | Add record button |
| `AdminRescheduleModal` | `RescheduleForm` | Reschedule |
| `AdminTransferSessionModal` | `TransferForm` | Transfer therapist |
| `AdminEditSessionModal` | `EditBookingForm` | Edit, Edit notes |
| `AdminBookNextPackageSessionModal` | `BookNextForm` | Book next session (row, ⋮, packages view) |
| `SessionCompletionModal` | `CompleteSessionForm` ("Mark complete") | Mark complete (admin/superadmin) |
| `ConfirmModal` | No longer used here: Delete uses `TypedConfirmModal` (D10) | |

Changes in the move:

- **Transfer fee now reaches the server.** `adminApi.transferSession` used
  to drop `transfer_fee_amount`, `transfer_fee_method` and
  `transfer_fee_receipt_url`, though koott-b reads them; it sends them now.
- **Fewer calls** (shared rate limit on `/api/admin/*`): free times are read
  for the one picked day (`adminApi.getFreeTimes`) and cached 30 s; the old
  30 s polling is gone (it re-reads when the window regains focus, at most
  every 30 s). The month-range availability calls the reschedule and new
  booking modals made, whose results nothing used, are dropped. The client
  search is server-side (`adminApi.searchClients`), debounced 300 ms and
  cached; the therapist list is shared and cached.
- **Edit loads the full booking** before it can save, so fields the table
  row doesn't carry aren't sent back empty.
- **New client password.** As before, the form has no password field: New booking
  generates one (14 characters, meets the policy). Add record sends none: koott-b
  makes one that nobody is told, and the client uses "Forgot password".
- **Uploads** (payment screenshots, completion attachments) use
  `adminApi.uploadImage`, with the old types and the 15 MB limit.
- **Operations' daily tools** (story 5.3). Add record can make a new client in the
  form, as New booking does; an email or phone in use (409 `CLIENT_EXISTS`) offers
  the client who has it. New booking has an emergency contact. Reschedule and Book
  next take a date that has passed, with a typed time, and say that nothing is sent.
  Edit (here and in finance) has "Couple package of 3" and "of… (custom)", saved as
  `couple` with that `session_count` (`src/lib/coupleType.js`). The drawer's Source
  reads `booked_by`: Website, Admin-created, Add record or Not recorded. One
  `request_key` per opened form goes to all four booking calls.
- **Mark complete asks the therapist's questions** (story 5.2): the client
  status, the client's details (both people for a couple), the intake questions
  5 to 11 and To Operation (was "Message to Operations"), in the words, choices
  and order of the therapist's window (`src/lib/sessionCompletionAnswers.js`).
  None is required, and no earlier session's answers are filled in: the pre-fill
  route is the therapist's only. An unanswered question is left out of the request.
- **Mark complete opens with the session's saved texts** (story 5.2): a session
  that was completed before and undone still has its status, answers, summary,
  messages and files. The form reads the session anew when it opens and shows
  them, with the client's details; what is left as it was is not sent, so a
  newer one stays. Saved files have no remove button, as koott-b keeps them. An emptied box
  says that the saved text stays. Private notes are never shown here: a line says
  when some are stored, and new ones are added below them. If the session or its
  answers can't be read, the form says so and can still be sent. A detail the client's record kept is named in the toast.
  After a save without a clear answer the form says that the session may have
  been saved, and if the next try finds it completed, that the earlier one most
  likely worked. Enter in Location no longer saves.
- The drawer's "Loading booking…" title workaround is gone: `DetailDrawer`
  now always names its dialog (`aria-label` falls back to the title,
  `ariaLabel`, "Loading…" or "Details").
- A toast's action (Undo) stays clickable while a drawer is open: the
  Toaster region is a React Aria top layer, so the open drawer doesn't make it
  inert.

The old inline modals (details, feedback, therapist message, no-show
confirm, cancel & refund confirm, on-hold confirm) are gone: their content is
in the drawer, and their confirms are Undo toasts or typed confirms.

## End-to-end test

`npm run e2e` (Playwright, not part of `npm test`; first time:
`npx playwright install chromium`). It starts `next dev` on port 3100 (its
own `.next-e2e` folder), signs in as an admin through localStorage the way
`AuthContext` restores a session, and answers every backend call in the page
(`e2e/support/mockBackend.mjs`; anything else off localhost is refused). The
flow (`e2e/admin-bookings.spec.mjs`): create a booking → reschedule it from
its drawer → mark it complete → Undo; then mark another booking a client
no-show → Undo.

## Links into the page

| Link | Does |
|---|---|
| `?booking=<id>` | The open drawer (pushes one history entry; Back closes it) |
| `?open=<id>` (inbox, ⌘K) | Opens the drawer; becomes `?booking=<id>` |
| `?refund=<id>` (inbox refund requests) | The id is a refund request's: one `GET /refunds?status=open` finds its session (an id that isn't an open request is taken as a session id). Opens that booking's drawer and asks Cancel + refund; for a booking already cancelled it says so (the request waits for Operations under Refund requests). The server reuses an open request, so no duplicate is made |
| `?new=1` (⌘K) | Opens New booking |
