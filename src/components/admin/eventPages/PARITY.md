# Event pages: what the old page had, and where it is now

Admin redesign Phase 5. The old list was `src/app/admin/events-cms/page.js`
(267 lines). The route now renders `EventPagesPage` from this folder; the
old code was replaced, not kept. `/marketing/events-cms` re-exported the
old page and now renders the same `EventPagesPage` (the portal's layout
loads `@/styles/board/admin.css`, once: story 16.1, CM-21). The create page (`events-cms/create`,
slug only) and the builder (`events-cms/[id]/edit`, form + live preview)
are full pages; the builder now sits inside the admin shell (see the plan).

**Data:** `GET /api/event-pages/admin?limit=200` (most recently updated
first). One request, kept 30 s (`useCachedLoad`); Refresh asks again. No
polling. Status and search filter in the browser, so typing sends nothing.
Calls go through `staffFetch` (no retries). Admins, superadmins and
Marketing, as before (`allowRoles('marketing')`). No CSV: the endpoint has
no `format=csv`.

| Old page | Now |
|---|---|
| "Create New Event Page" (header) and "Create your first event page" (empty state) | **New event page** (header, and the empty state) → `<dashboard>/events-cms/create` |
| Search (debounced 500 ms, sent to the server, then filtered again in the browser by slug / SEO title) | Search in the toolbar, in the URL (`q`), debounced, in the browser only: slug, SEO title, SEO description |
| Status filter: All / Published / Draft (browser) | Status checkboxes in the filter panel, in the URL; saved views (`page=event-pages`) |
| Table: SEO title ("Untitled page") + `/events/<slug>`, status badge, updated | `AdminTable`: the same title and path, status chip, updated, created, public link |
| ⋮ View (`/events/<slug>`, new tab) | ⋮ **View on site**, the link in the row, the drawer's **View on site** |
| ⋮ Edit | Row **Edit** button, ⋮ Edit, drawer **Edit** → `<dashboard>/events-cms/<id>/edit` |
| ⋮ Delete (`window.confirm`, errors in `alert`) | ⋮ **Delete…** and the drawer ⋮: typed confirm (type the SEO title, or the slug for an untitled page); errors in a toast. No undo: the endpoint deletes the row |
| Error banner on a failed load | The table's error with Retry; a failed Refresh shows a banner above the table |
| The first 50 pages (`limit: 50`) | The 200 most recently updated; a note says so when there are more |
| — | **Drawer** (new): `?eventPage=<id>`, `?open=<id>` maps to it. SEO description, status, public link, SEO title, canonical URL, updated / created |

**Publish / unpublish:** the old list had none, so none was added. The
builder sets the status (draft / published), as before.
