# Therapist onboarding: what the old page had, and where it is now

Admin redesign Phase 5. The old page was
`src/components/hr/TherapistOnboardingPage.jsx` (one card per therapist).
`/admin/therapist-onboarding` and `/hr/onboarding` (which shares it, and
loads BoardUI's sheet itself) now render `TherapistOnboardingPage` from this
folder, with `base` set to `/admin` or `/hr` for its links. The old file
was removed in Phase 6.

**Data:** `GET /api/people/therapist-onboarding` returns every active
therapist with their steps (`{ therapists }`, least done first, no paging,
no server filters), so the table gets the whole array and the filters run
in the browser. One request per visit, kept 30 s (`useCachedLoad`);
Refresh asks again. Sending a task doesn't reload the list (the steps only
change once the therapist acts), as before.

**Who may call what:** the list is HR (admins and superadmins pass);
`POST /api/tasks` is open to staff. Saved views are open to HR. There is no
History section: the steps are worked out from the therapist's record, not
logged.

**URL keys:** filters `q`, `progress` (`incomplete`,`complete`), `missing`
(`login`,`profile`,`pricing`,`availability`,`calendar`,`group`); drawer
`onboarding=<psychologist id>`; `?open=<id>` becomes `?onboarding=`.

**CSV:** `exportUrl` = `/people/therapist-onboarding?<current query>`
(`adminApi.downloadCsv` adds `format=csv`). Needs koott-b's `?format=csv`
on that endpoint (the parallel koott-b work).

**Forms:** none. Therapists are added and edited on the Therapists page;
this page only links there, as before.

## Page

| Old page | Where it is now |
|---|---|
| Heading "Therapist onboarding" | Same, with a one-line description. |
| "+ Add a therapist" link (`/hr/therapists` or `/admin/therapists`) | **Add a therapist** link, header (same target). |
| Cards: name, designation · email, done/total chip, progress bar, step list | `AdminTable`: Therapist (name, designation · email), **Progress** (done/total chip and bar), **Still to do** (the missing steps), **Added**. Rows open the drawer, which has the full step list. Keyboard shortcuts. |
| Server order (least done first) | Same order. |
| "Loading…" / error line / "No active therapists." | Skeleton rows / the table's error with Retry / the same empty message. |
| — | Search (name, email, designation), filter panel (**Progress**, **Still to do**) with saved views, **Refresh**, **Export CSV**. |

## Actions

| Old page | Where it is now |
|---|---|
| Per missing step: link to where it's done (Set a login, Edit profile, Set pricing, Working hours → Therapists; Add to a group → Therapist groups) | Drawer **Steps**: the same labels and targets on this dashboard; the Therapists links now open that therapist's drawer (`?therapist=<id>`). |
| Calendar step: "Ask to connect" → task "Connect your Google Calendar" (high, due in 2 days, link to calendar settings); then "Task sent ✓" | Drawer **Ask to connect** (and **Ask to connect calendar** in the row ⋮ menu) → the same `POST /tasks` body; then "Task sent". |
| "Send the 10-step onboarding checklist to <first name>" (incomplete therapists) → `therapist_onboarding` task due in 14 days; then "Onboarding checklist sent ✓" | Row primary action **Send checklist**, the ⋮ menu, and the drawer's primary action **Send checklist to <first name>** → the same body; then **Checklist sent** (disabled). Remembered for the visit, as before. |
| — | **Open in Therapists** (drawer, ⋮ menu). |

No Undo: a task, once sent, has notified the therapist; there is no
delete-task endpoint to take it back.
