# Job applications: what the old page had, and where it is now

Admin redesign Phase 5. The old page was
`src/components/hr/ApplicationsPage.jsx` (stage pills, a list, one modal).
`/admin/applications` and `/hr/applications` (which shares it, and loads
BoardUI's sheet itself) now render `ApplicationsPage` from this folder. The
old file was removed in Phase 6.

**Data:** `GET /api/careers/admin/applications` in paged mode (`?page=`,
`limit` 50; koott-b `a682fbe`), newest first, more on scroll
(`useInfiniteList`). `stage` and `career_id` go to the server, so the
table, its count and the CSV match. The Job filter's options come from
`GET /api/careers/admin?status=all&limit=100` (one request, kept 30 s;
admins get every job, HR the open ones), plus any job seen on a loaded
application. No polling.

A drawer opened on an application that isn't on the pages loaded so far
(a link, `?open=`) asks once for the newest 500 (unpaged, kept 30 s) and
finds it there; there is no get-one endpoint.

**Who may call what** (koott-b `routes/careers.js`): the list, the update
and `GET /careers/admin` are `allowRoles('hr')` (HR, admins and
superadmins pass). Saved views (`/admin/views`) are open to HR.

**URL keys:** filters `stage`, `career_id`; drawer `application=<id>`
(`?open=<id>` becomes `?application=`).

**CSV:** `exportUrl` = `/careers/admin/applications?<stage, career_id>`
(`adminApi.downloadCsv` adds `format=csv`; the server ignores page/limit
for the export).

## Page

| Old page | Where it is now |
|---|---|
| Heading "Applications" | "Job applications" (the nav's name), with a one-line description. |
| List rows: name, job · applied date, stage chip | `AdminTable`: Applicant + email, Job, **Stage** (inline select), Interview (time + interviewer), Applied. Rows open the drawer. Keyboard shortcuts (j/k, Enter, `e` focuses the stage select, ?). "Showing 50 of N". |
| "Upcoming interviews" card (from an hour ago, soonest first; a click opens the application) | Same card above the table, from the applications loaded so far (the old page read the newest 500; this reads the pages on screen). |
| "Loading…" / error line | Skeleton rows / the table's error with Retry. |
| "No applications yet." | Same, or "No applications match these filters." with **Clear filters**. |
| — | **Refresh**, **Export CSV**, filter panel, saved views. |

## Filters

| Old page | Where it is now |
|---|---|
| Stage pills: All, Applied, Interview, Offer, Hired, Rejected | Filter panel **Stage** select ("Any stage" = All); sent to the server. |
| — | Filter panel **Job** select (`career_id`); sent to the server. |

No search: the endpoint has none, and filtering only the loaded pages in
the browser would miss applications further down.

## Actions

| Old page | Where it is now |
|---|---|
| Modal: email (mailto), phone (tel), Open résumé, LinkedIn, cover note | **Drawer** (`?application=`): **Contact** (same links), **Cover note**. |
| Stage buttons in the modal (each saved at once) | **Stage** buttons in the drawer, and the **Stage** select in the table → `PATCH … { stage }`. Each shows at once with an **Undo** toast (15 s) that sends the previous stage through the same call. Moving an application off Applied closes its "Review the application" task (the server does); Undo doesn't reopen that task. |
| Interview date and time, interviewer, notes, Save; note about the HR calendar task | **Interview and notes** (drawer primary action, ⋮ menu) → form drawer: date and time (IST), interviewer, notes, the same note → `PATCH … { notes, interview_at, interviewer }`. **Clear the interview time** sends `interview_at: null`. |
