# Training: what the old page had, and where it is now

Admin redesign Phase 5. The old page was
`src/components/training/TrainingAdmin.jsx` (two tabs, two modals).
`/admin/training` and `/hr/training` (which shares it, and loads BoardUI's
sheet itself) now render `TrainingPage` from this folder. The old file was
removed in Phase 6. The therapists' and staff's own training pages
(`/psychologist/training`, `/staff/training`) are a different component and
are unchanged.

**Data:** two whole lists, no paging, no server filters:
- `GET /api/training` (`trainingApi.list`): every course, drafts included,
  with its lessons. Feeds the Courses section and the course drawer.
- `GET /api/training/progress` (`trainingApi.progress`): published courses
  and one row per person with `{ id, done, total }` per course. Feeds the
  table; its filters run in the browser.

One request each per visit, kept 30 s (`useCachedLoad`); Refresh asks
again. Changes patch the courses list in place; progress is asked for again
only when it can have changed (publish, unpublish, delete, a lesson added
to or removed from a published course). No polling.

**Who may call what** (koott-b `routes/training.js`): every route here is
`allowRoles('hr')` (HR, admins and superadmins pass). Saved views
(`/admin/views`) are open to HR.

**URL keys:** filters `q`, `role` (comma list of role labels), `course`
(`<id>`), `progress` (`finished`, `in_progress`, `not_started`); drawers
`course=<id>` (`?open=<id>` becomes `?course=`) and `person=<key>` (a
progress row).

**CSV:** `exportUrl` = `/training/progress` (the endpoint takes no filters;
`adminApi.downloadCsv` adds `format=csv`). One row per person and course.
The table's filters are browser-only, so the CSV is always the full list.

## Page

| Old page | Where it is now |
|---|---|
| Heading "Training" | Same, with a one-line description. |
| Tabs "Courses" / "Progress" | Both on one page: the **Courses** section on top, the **Progress** table under it. |
| "+ New course" | **New course** (Courses section header, and the empty state) → form drawer. The new course opens in its drawer. |
| Course cards (title, audience, required, Published/Draft chip, description, lessons) | **Courses** section: one row per course (title, audience · required · N lessons, Published/Draft chip); a click opens the **course drawer** (`?course=`), which has the description and the lessons. |
| Progress table: a row per person (name, role), a column per published course (`—`, `2/5`, **Finished**) | `AdminTable`: Person + role, **Finished** (N of M courses), then a column per published course (same `—` / `2/5` / **Finished** chip). Rows open the person's drawer. Keyboard shortcuts (j/k, Enter, /, ?). |
| "Loading…" / error line | Skeletons / the table's error with Retry; a failed Refresh shows an alert above. |
| "No courses yet." / "Publish a course to see progress." | Same sentences as empty states. |
| Green "Published — N people got a task" line | A toast with the same text. |
| — | **Refresh**, **Export CSV**, filter panel, saved views, search. |

## Filters

The old page had none. New, all in the browser: search (name or role),
**Progress** (Finished / In progress / Not started; for the picked course,
or over all of a person's courses), **Course** (published courses),
**Role**.

## Actions

| Old page | Where it is now |
|---|---|
| New course modal: title, description, audience, Required checkbox | **New course** form drawer: same fields, errors next to the fields → `POST /training/courses`. Starts as a draft, as before. |
| Edit (course card) | **Edit** (course drawer) → same form → `PATCH /training/courses/:id`. If it gives out tasks (a published required course), the toast says how many. |
| Publish / Unpublish (course card) | **Publish** / **Unpublish** (course drawer primary action) → `PATCH /training/courses/:id { is_published }`. No Undo: publishing a required course creates tasks that unpublishing doesn't take back. |
| Delete with `window.confirm` | **Delete course…** (course drawer ⋮) → typed confirm (type the course title) → `DELETE /training/courses/:id`. |
| "+ Add a lesson" modal: title, what to read, video link, resource link | **Add a lesson** (course drawer) → form drawer, same fields → `POST /training/courses/:id/lessons`. Links must start with http(s) (the server dropped anything else without saying so). |
| ✕ on a lesson with `window.confirm` | **Remove** (bin icon on the lesson) → typed confirm (type the lesson title) → `DELETE /training/lessons/:id`. |
| Lesson ▶ / 📎 markers | **Video** / **Resource** links on each lesson in the drawer. |
| — | **Edit** a lesson (pencil icon) → `PATCH /training/lessons/:id` (the endpoint existed; the old page had no way in). |
| — | **Person drawer** (`?person=`, a progress row): each of their courses with how far they are; a course name opens its drawer. |
| — | Course drawer **Progress** section (published courses): "N of M finished · K in progress". |

Not added: reordering lessons (`PATCH /training/lessons/:id { position }`
exists, but the old page had no reorder either).
