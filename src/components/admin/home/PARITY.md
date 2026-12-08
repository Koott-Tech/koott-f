# Home: what the old `/admin` dashboard had, and where it went

Admin redesign S3.3. The old `src/app/admin/page.js` (521 lines) was a
dashboard of platform totals. Home replaces it: the period's KPIs as one
row at the top (HomeNumbers, 8 Dec 2026), the day's action queue, then the
funnel and therapist utilisation (decisions D3 B and D4). The old
`/admin/today` page (Operations' `OpsToday`) is folded into the queue and
now redirects to `/admin`.

| Old dashboard | Where it is now |
|---|---|
| Own sign-in and role check (redirect to `/`, or to the role's dashboard; "Access Denied" box) | Removed. The admin layout's shell (`AdminShell` → `shellAccess` in `src/lib/admin/shell.js`) already lets in only admins and superadmins and sends anyone else to their own dashboard or `/`. |
| Full-screen spinner while loading | Skeletons per card (queue cards, KPI cards, funnel, utilisation). |
| Error box with "Try again" | Per part: a queue card shows its own error; the numbers show an empty state with **Try again** (forces a fresh request past the 60 s cache). |
| Date range filter (`DateRangePicker`, this month by default) | Period picker: 7 / 30 / 90 days and This month, kept in the URL as `?period=` (30 days by default, as the metrics endpoint). Free date ranges are dropped: presets keep the period cache small and each card compares against the same-length period before. |
| Total Clients (all time) | **New clients** in the period, with change vs the previous period. The all-time total is on the Clients page ("Showing N clients"). |
| Total Doctors (all time) | Dropped as a card. Every therapist with availability is listed in **Therapist utilisation**; the full list is on Therapists. (The label was also the last "Doctors" on Home: see naming below.) |
| Total Bookings | **Bookings** booked in the period, with change. |
| Recent Activity (bookings in the last 7 days) | **Bookings** with the 7 days preset. |
| Booking status: Upcoming | Bookings page (default view is Upcoming); today's are in **Sessions today**. |
| Booking status: Rescheduled | Bookings → Status: Rescheduled. Reschedule *requests* are in the queue's **Requests** card. |
| Booking status: Pending (past, awaiting action) | **Needs marking** in the queue: the five newest, each opening its booking, with the total and a link to Bookings → Status: Pending. |
| Booking status: Completed | **Completed** KPI (with change). |
| Booking status: No-show | **No-shows** KPI (with change; a drop shows green). |
| Booking status: Cancelled | **Cancelled** KPI (with change; a drop shows green). |
| "% of total" under each status | Dropped. The KPI cards show change vs the previous period instead (D4). |
| Refresh button (cleared a 10-minute local cache) | Dropped. Numbers are cached 60 s per period and reload on the next visit; Try again forces it after an error. |
| Recent Activity list (latest 5 bookings, "View All") | Dropped from Home: the Bookings page sorts by newest booking by default, and the bell inbox lists what needs attention. Home's queue lists what needs doing today instead. |
| `console.log` noise (8 calls) | Gone (S1.8). |

## From `/admin/today` (OpsToday, admin copy)

| Old Today | Where it is now |
|---|---|
| Today's sessions (time, client with therapist, status, Meet link) | **Sessions today**: same data (`useTodayData`), plus a status chip, the client name opening the client drawer, and **Open** to the booking drawer (`/admin/bookings?booking=<id>`). |
| Leads to call (link to `/admin/leads?lead=<id>`) | **Leads to call**, links now `/admin/leads?open=<id>` (the Leads page maps `open` to its drawer in S3.4). |
| Overdue tasks | **Overdue tasks**, same links (`/admin/tasks?task=<id>`). |

`/operations` still renders `OpsToday` as before; only its data loading moved
into `src/components/ops/useTodayData.js`, which Home shares.

## Naming

"Doctors" → "Therapists" in admin text: the Rescheduling table header, the
Therapists page's **Add therapist** button and its toast, the add / edit
therapist modal (`DoctorModal`), the psychiatry pricing modal's fallback, and
the Finance pages' labels (wallet, earnings, "therapist receives", search
placeholders). Routes, API calls, identifiers, the Finance CSV column names
are unchanged. The hidden `/admin/doctors` page was removed in Phase 6.
