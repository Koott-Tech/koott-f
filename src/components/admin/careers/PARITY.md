# Careers: what the old page had, and where it is now

Admin redesign Phase 5. The old list was `src/app/admin/careers/page.js`
(318 lines). The route now renders `CareersPage` from this folder; the old
code was replaced, not kept. `/hr/careers` re-exported the old page and now
renders the same `CareersPage` (the HR layout loads `@/styles/board/admin.css`,
once: story 16.1, CM-21).
The editors (`careers/new`, `careers/[id]/edit`) render `CareerEditor` from this
folder since story 16.3a (BoardUI parts; same fields, words, checks and body,
held by `e2e/careers-editor-calls.spec.mjs`).

**Data:** `GET /api/careers/admin?status=all&limit=500` (every column,
newest first). One request, kept 30 s (`useCachedLoad`); Refresh asks
again. No polling. Status and search filter in the browser, so typing sends
nothing. Calls go through `staffFetch` (no retries). Admins, superadmins and
HR, as before (`allowRoles('hr')`). No CSV: the endpoint has no
`format=csv`.

| Old page | Now |
|---|---|
| "New Job" (header) and "Create First Job" (empty state) | **New job** (header, and the empty state) → `<dashboard>/careers/new` |
| "N Jobs" count beside the title | The table footer count |
| Search (server `search`: title, short description, department; one request per keystroke) | Search in the toolbar, in the URL (`q`), debounced, in the browser: title, department, location, short description, slug |
| Status select: All / Open / Draft / Closed / Archived (server `status`) | Status checkboxes in the filter panel (any mix), in the URL; saved views (`page=careers`) |
| Table: title, department, location, status badge, published | `AdminTable`: title + short description, department, location (Remote shown), status chip, published, updated, public link |
| ⋮ View (`/jobs/<slug>`, new tab; `/career/<slug>` until story 6.3) | ⋮ **View on site**, the link in the row, the drawer's **View on site** |
| ⋮ Edit | Row **Edit** button, ⋮ Edit, drawer **Edit** → `<dashboard>/careers/<id>/edit` |
| ⋮ Delete (custom "Are you sure" dialog) | ⋮ **Delete…** and the drawer ⋮: typed confirm (type the title). No undo: the endpoint deletes the row |
| Only the first 20 jobs (no `limit` sent; the server's default) | Up to 500 in one request |
| — | **Drawer** (new): `?career=<id>`, `?open=<id>` maps to it. Short description, status, featured, department, location, remote, type, level, experience, how to apply, public link, published / created / updated |

**Publish / unpublish:** the old list had none, so none was added. The
editor sets the status (open, draft, closed, archived), as before.

**Known, unchanged:** the server applies `status` only for admins and
superadmins; for HR it returns open jobs only (`careerController`
`isAdminContext`), so HR never sees drafts or closed jobs here. That was
true of the old page too; fixing it is a koott-b change.
