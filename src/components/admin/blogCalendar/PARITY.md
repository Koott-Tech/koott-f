# Blog calendar: what the old page had, and where it is now

Admin redesign S7.3. The old page was `src/components/marketing/BlogCalendar.jsx`
(142 lines, deleted); `/marketing/blog-calendar` now renders
`BlogCalendarPage` from this folder, a `KitPage` (its own `BoardRoot`).

**Data:** unchanged calls. `GET /api/blog-calendar` once, kept 30 s
(`useCachedLoad`), and again after a plan or a review is sent, or on
Refresh. No polling. `POST /blog-calendar/plan` and
`POST /blog-calendar/review` as before. The therapist list
(`GET /tasks/people`) now loads only when the review form opens (it loaded
with the page before). Marketing, admins and superadmins
(`allowRoles('marketing')`).

| Old page | Now |
|---|---|
| Board / Month toggle (state, lost on reload) | BoardUI `SegmentedControl`, in the URL (`?view=month`); the month too (`?month=2026-12`) |
| "+ Plan a post" → modal: working title, target date, notes | **Plan a post** → `FormDrawer`: working title (required, an error next to it), target date (BoardUI date picker), notes. Unsaved changes ask before closing. A toast, then the calendar reloads |
| Board: five stage columns with dots and counts; "Nothing here" | Same five columns as kit cards, each a labelled section (`h2`). They scroll sideways inside the board below 1280px (a focusable region), not the page |
| Card: title; target / published / with or checked by / updated line | Same wording |
| Card links: Edit (`/marketing/blogs/<id>/edit`), Write the draft (`/marketing/blogs/new`), Task / Review task (`/marketing/tasks?task=<id>`) | Same links (Next `Link`, under the dashboard the page is opened in, which is `/marketing`), each with the post's name for screen readers |
| "Send to a therapist" / "Check again" → modal with the old person picker (therapists only) | → `FormDrawer` with the kit's `PeoplePicker` (BoardUI ComboBox, therapists only). "Pick a therapist." next to the field when empty. A toast, then the calendar reloads |
| Month: ‹ › buttons, a 7-column grid of divs, up to 3 titles per day (not clickable) | A `<table>` with a caption and weekday headers; "Previous month" / "Next month" buttons, and **Today** when away from this month. Up to 3 items per day (+n), each a link to the post's editor or the plan's task; on phones the cells show dots, and the month is listed in full under the grid |
| "Loading…" | A spinner |
| Error line (also for a failed save) | An alert with Retry for a failed load; a failed save keeps the form open with the server's message |

Nothing was dropped. **Tab title:** "Blog calendar".
