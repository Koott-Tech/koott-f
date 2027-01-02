# Therapists: what the old page had, and where it is now

Admin redesign S3.5. The old `src/app/admin/therapists/page.js` (634 lines:
a card per therapist, an inline "Edit profile" modal, and the
`WorkingHoursModal`, `BlockedTimeModal` and `DoctorModal` it opened) served
`/admin/therapists` and, re-exported, `/hr/therapists`. Both routes now
render `TherapistsPage` from this folder (`/hr/therapists` loads BoardUI's
sheet itself, as `/operations/leads` does). The old modal files
(`DoctorModal`, `WorkingHoursModal`, `BlockedTimeModal`,
`PsychiatryPricingModal`) and the hidden `/admin/doctors` page were removed
in Phase 6; `/admin/doctors` redirects to `/admin/therapists`.
`AdminFreeTimes` stays: `/finance/sessions`' edit modal uses it.

URL keys: the filters `q`, `status` (active,inactive), `group` (`<id>` or
`none`), `calendar` (synced,not_synced), `role` (therapist,psychiatrist),
`flags` (duplicate,no_bookings), `dateFrom` / `dateTo`, and the drawer
`therapist=<psychologist id>`. `open=<id>` (⌘K search) becomes
`therapist=<id>`.

Data: `GET /admin/therapists/summary?dateFrom&dateTo` returns every
therapist at once, so the range goes to the server and every other filter
runs in the browser (no request per filter). `GET /admin/therapist-groups`
adds each therapist's group and active flag (one more request; Operations
can't read it, so Status and Group are hidden for them). Both are cached
30 s. Drawer tabs load their own data only when opened (cached 30 s). No
polling.

**CSV export: not offered.** The summary endpoint has no `?format=csv`
(koott-b `utils/adminCsvLists.js` covers bookings, users and leads only).
Adding it is backend work, left out here.

## Page

| Old page | Where it is now |
|---|---|
| One card per therapist: photo, name, email, phone | **Table** row: photo (sized inline), name, email · phone. Click opens the drawer. |
| Status: LINKED / UNLINKED badge | "Not linked to a profile" chip in the drawer; the row's primary action reads **Link profile**. (The summary now lists the psychologists table, so every row is linked in practice.) |
| G-Calendar: SYNCED / NOT SYNCED | **Calendar** column, and a chip in the drawer. Filter panel → **Calendar**. |
| Bookings count, last booking (for the range) | **Bookings** and **Last booking** columns; the drawer's Overview adds completed and revenue. |
| Date range picker (this IST month by default) | Filter panel → **Bookings between** (`dateFrom`/`dateTo`), same default. The range always has two ends: Clear goes back to this month. |
| Search (name or email) | Search field (name, email or phone), debounced 300 ms into `?q=`. |
| "N therapists" count | Table footer: "Showing N of M therapists". |
| Refresh button (toast "Therapists refreshed") | **Refresh** button (asks the server past the cache). |
| Possible-duplicate warning box, with each group's rows | Yellow notice with the count and **Show them** (sets `flags=duplicate`); each row has a **Possible duplicate** chip, and its drawer explains what to do. |
| Duplicate rows outlined in amber | Chip on the row (theme tokens). |
| — | Filter panel: **Status** (active / inactive), **Group**, **Role** (therapists / psychiatrists), **Needs a look** (possible duplicates, no bookings in the range). Saved views (`page=therapists`). |
| — | **Group** column: inline select with Undo (`PUT /admin/psychologists/:id/therapist-group`). |
| — | Keyboard shortcuts (j/k, Enter, /, e, ?). |
| "No therapists found matching your search" | Empty state with **Clear filters** (or **Add therapist** when nothing is filtered). |

## Actions

| Old page | Where it is now |
|---|---|
| **Add therapist** → `DoctorModal` (add mode) | **Add therapist** → form drawer. Same fields: first and last name, phone (+91, digits only), email, designation, "Sees clients in person (Offline)", cover image upload (`adminApi.uploadImage`), registration number, intro video link and still, approaches, videos, writing and media. Same required fields (first, last, email, phone) and the same `POST /admin/psychologists` body (only changed: Save waits while the image uploads). |
| Temporary password in `window.prompt` | **Temporary password** dialog with Copy, shown once after create or link. |
| **Edit Profile** / **Link Profile** → inline modal | Row primary action **Edit** / **Link profile**, the row menu, and the drawer's primary action → form drawer. Same fields (first, last, email, phone, designation, experience, area of expertise, card intro with 220 limit and counter, about) and checks (first name, email, designation required). Edit → `PUT /admin/psychologists/:id`, with the new password only when **Reset password** is on and one is typed; Link → `POST /admin/psychologists`. Server errors show in the form, which stays open. |
| **Working hours** → `WorkingHoursModal` | Drawer **Hours** tab (the week at a glance) and **Working hours** (drawer header, row menu) → form drawer. Same presets, "Copy Monday to every day", several shifts a day, half-hour times to midnight, per-day checks (ends after start, at least 1 hour, no overlap), the slot preview, the migration notice (Save off until it runs). Save → `PUT …/working-hours`; the answer's message and any booked sessions now outside the hours show in a dialog. |
| **Blocked time** → `BlockedTimeModal` (the therapist's own panel) | Drawer **Blocked time** tab: blocked dates and weekly blocks, each with **Unblock** (`DELETE …/date-blocks/:id`, `…/recurring-blocks/:id`). **Block time** (drawer, row menu) → form drawer: a date or every week (next six months), the whole day, a range or chosen hours from their working hours (common hours across weekdays), the same checks, one `POST` per weekday, and the Google Calendar note when a block didn't sync. |
| — (pricing was only on the hidden Doctors page) | **Psychiatry pricing** (psychiatrists: drawer menu and **Pricing** tab, row menu) → form drawer: the old `PsychiatryPricingModal` fields (15 / 30-min prices, packages with the per-consult note, suggested packages, add / remove), Save off unless the designation is Psychiatrist, `PUT …/psychiatry-pricing`. |
| — (new, story 5.3) | **Edit profile → Price and plans** (HR, Admin, superadmin; not for psychiatrists): the price of a session, each plan's price, sessions and validity, **Add plan**. Only what was changed is sent. HR's prices are suggestions that Admin approves. A stored plan can't be deleted yet: koott-b can't delete one by its id. |
| — (new, 2 January 2027) | **Edit profile → Photo, Intro video, Videos, Writing and media, Sessions and concerns, Approaches, Training, Questions and answers, Clinic, Google search** (HR, Admin, superadmin): the whole public profile (`profileDetails.js`, `ProfileFields.jsx`). Pictures are uploaded; videos and articles are links. Only what was changed is sent. |
| — (new, story 5.10) | **New password…** (row menu, drawer menu; linked, active therapists) → a confirm → `POST /admin/psychologists/:id/new-password`, for HR `/people/psychologist/:id/new-password` → the password, shown once. |
| — | Drawer **Free times** tab: a day and a session length → that day's free starts (`GET …/availability`, as the Bookings forms). |
| — | Drawer **Group** select (moves the therapist; toast). |
| — | Drawer **History** tab (the audit log for the record), **See their bookings** (admin only: `/admin/bookings?psychologist_id=…&status=all`), **Copy email**. |
