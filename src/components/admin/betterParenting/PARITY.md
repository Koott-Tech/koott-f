# Better Parenting: what the old page had, and where it is now

Admin redesign S7.3. The old list was the inline
`src/app/admin/better-parenting/page.js` (152 lines);
`/superadmin/better-parenting` re-exported it. Story 9.2 made
`/superadmin/better-parenting` one 307 to `/admin/better-parenting` (query
kept; `next.config.mjs`), so one route now renders `BetterParentingPage` from this folder, which is the shared
`../cms/HeroPagesList.jsx` over `BETTER_PARENTING` (`betterParentingData.js`,
built with `../cms/heroPages.js`; Assessment pages uses the same list). The
old code was replaced, not kept. The builder routes
(`/admin/better-parenting/create`, `/admin/better-parenting/edit/[id]`) are
unchanged full pages inside the shell; the public site reads this content.

**Data:** `GET /api/better-parenting/admin?limit=200` (every column, newest
created first). One request, kept 30 s (`useCachedLoad`); Refresh asks
again. No polling. Status and search filter in the browser. Calls go
through `staffFetch` (no retries). Admins and superadmins only
(`requireAdmin`), as before. No CSV.

| Old page | Now |
|---|---|
| Role check in the page: signed out → `/`, not admin / superadmin → `/profile` | The shell's check (`/admin`: admins and superadmins; `/superadmin`: superadmins). Marketing has no route to it, as before |
| "Create New" → `/admin/better-parenting/create` | **New page** (header, and the empty state) → `/admin/better-parenting/create` (the only builder route) |
| Search box (server `search`: slug, hero title, SEO title; one request per pause in typing) | Search in the toolbar, in the URL (`q`), debounced, in the browser over the same three fields |
| — (no status filter) | Status checkboxes (Published / Draft), in the URL; saved views (`page=better-parenting`) |
| Only the newest 20 pages (`limit: 20`) | The newest 200; a note says so when there are more |
| Table: hero title + `/better-parenting/<slug>`, status badge, updated date | `AdminTable`: hero image + title + path, status chip, updated, created, public link |
| ⋮ View (`/better-parenting/<slug>`, new tab) | ⋮ **View on site**, the link in the row, and the drawer's **View on site** |
| ⋮ Edit → `/admin/better-parenting/edit/<id>` | Row **Edit** button, ⋮ Edit, drawer **Edit** → the same route |
| ⋮ Delete (`confirm()`; `alert()` on error) | ⋮ **Delete…** and the drawer ⋮: typed confirm (the hero title; the slug when it has none). A toast on success or error. No undo |
| Full-screen "Loading..." | Skeleton rows; a failed load shows the table's error with Retry |
| — | Stat cards: all pages, published, drafts |
| — | **Drawer** (new): `?parentingPage=<id>`, `?open=<id>` maps to it. Hero image, hero text (or SEO description), status, public link, menu order, SEO title and description, updated / created |

**Publish / unpublish:** the old list had none, so none was added. The
builder sets the status, as before.

**Tab title:** "Better Parenting" (`metadata` in each route's `page.js`).
The builder routes are client pages and keep the site's default title.
