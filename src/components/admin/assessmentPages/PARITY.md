# Assessment pages: what the old page had, and where it is now

Admin redesign S7.3. The old list was the inline
`src/app/admin/assessments/page.js` (176 lines); `/superadmin/assessments`
and `/marketing/assessments` re-exported it. Story 9.2 made
`/superadmin/assessments` one 307 to `/admin/assessments` (query kept;
`next.config.mjs`), so two routes now render
`AssessmentPagesPage` from this folder, which is the shared
`../cms/HeroPagesList.jsx` over `ASSESSMENT_PAGES` (`assessmentPagesData.js`,
built with `../cms/heroPages.js`; Better Parenting uses the same list). The
old code was replaced, not kept. The builder routes (`assessments/create`,
`assessments/edit/[id]`, under `/admin` and `/marketing`) are unchanged
full pages inside the shell; the public site reads this content.

**Data:** `GET /api/assessments/admin?limit=200` (every column, newest
created first). One request, kept 30 s (`useCachedLoad`); Refresh asks
again. No polling. Status and search filter in the browser, so typing sends
nothing. Calls go through `staffFetch` (no retries). Admins, superadmins and
Marketing (`allowRoles('marketing')`), as before. No CSV: the endpoint has
no `format=csv`.

| Old page | Now |
|---|---|
| Role check in the page: signed out → `/`, not admin / superadmin / marketing → `/profile` | The shell's check (`/admin`: admins and superadmins; `/superadmin`: superadmins; `/marketing`: marketing, admins, superadmins). Same roles; the API checks them too |
| "Create New" → `<dashboard>/assessments/create` | **New assessment page** (header, and the empty state) → `/marketing/assessments/create` on Marketing's page, else `/admin/assessments/create`. From `/superadmin/assessments` the old link went to `/superadmin/assessments/create`, which doesn't exist |
| Search box (server `search`: slug, hero title, SEO title; one request per pause in typing) | Search in the toolbar, in the URL (`q`), debounced, in the browser over the same three fields |
| — (no status filter) | Status checkboxes (Published / Draft) in the filter panel, in the URL; saved views (`page=assessment-pages`) on `/admin` and `/superadmin` only (`/admin/views` is admins only) |
| Only the newest 20 pages (`limit: 20`) | The newest 200; a note says so when there are more |
| Table: hero title + `/assessments/<slug>`, status badge, updated date | `AdminTable`: hero image + title + path, status chip, updated, created, public link |
| ⋮ View (`/assessments/<slug>`, new tab) | ⋮ **View on site**, the link in the row, and the drawer's **View on site** |
| ⋮ Edit → `<dashboard>/assessments/edit/<id>` | Row **Edit** button, ⋮ Edit, drawer **Edit** → the builder under `/marketing` or `/admin` (as New) |
| ⋮ Delete (`confirm()`; `alert()` on error) | ⋮ **Delete…** and the drawer ⋮: typed confirm (the hero title; the slug when it has none). A toast on success or error. No undo: the endpoint deletes the row |
| Full-screen "Loading..." | Skeleton rows; a failed load shows the table's error with Retry |
| — | Stat cards: all pages, published, drafts |
| — | **Drawer** (new): `?assessmentPage=<id>`, `?open=<id>` maps to it. Hero image, hero text (or SEO description), status, public link, category, menu order, SEO title and description, updated / created |

**Publish / unpublish:** the old list had none, so none was added. The
builder sets the status, as before.

**Tab title:** "Assessment pages" (`metadata` in each route's `page.js`).
