# Blogs: what the old page had, and where it is now

Admin redesign Phase 5. The old list was inline in
`src/app/admin/blogs/page.js` (464 lines). The route now renders `BlogsPage`
from this folder; the old code was replaced, not kept. `/marketing/blogs`
re-exported the old page and now renders the same `BlogsPage` (the portal's
layout loads `@/styles/board/admin.css`, once: story 16.1, CM-21). The editors (`blogs/new`,
`blogs/[id]/edit`) are unchanged full pages; see the editor notes in the
plan.

**Data:** `GET /api/blogs/admin?status=all&limit=200` (card fields, newest
first; 200 is the server's cap). One request, kept 30 s (`useCachedLoad`);
Refresh asks again. No polling. Status and search filter in the browser, so
typing sends nothing. Calls go through `staffFetch` (no retries). Admins,
superadmins and Marketing, as before (`allowRoles('marketing')`). No CSV:
the endpoint has no `format=csv`.

| Old page | Now |
|---|---|
| "New Blog" button (header) and "Create First Blog" (empty state) | **New post** (header, and the empty state) → `<dashboard>/blogs/new` |
| Stat cards: Total, Published, Drafts | Same, as kit `StatCard`s, plus **Archived** |
| Stat card: Total views | Dropped: the list endpoint sends card fields only, without `view_count`, so it always showed 0 |
| Search box (server `search`: title, content, excerpt; one request per keystroke) | Search in the toolbar, in the URL (`q`), debounced, in the browser: title, excerpt, author, slug. The post body is not searched (the list has no body) |
| Status select: All / Published / Draft / Archived (server `status`) | Status checkboxes in the filter panel (any mix), in the URL; saved views (`page=blogs`) |
| Table: image, title + excerpt, author, status badge, views, created | `AdminTable`: thumbnail + title + excerpt, author, status chip, published, created, public link. Views dropped (see above) |
| ⋮ View Blog (`/blogs/<slug>`, new tab) | ⋮ **View on site**, the link in the row, and the drawer's **View on site** |
| ⋮ Edit | Row **Edit** button, ⋮ Edit, drawer **Edit** → `<dashboard>/blogs/<id>/edit` |
| ⋮ Delete (custom "Are you sure" dialog) | ⋮ **Delete…** and the drawer ⋮: typed confirm (type the title; the slug for an untitled post). No undo: the endpoint deletes the row |
| 401 signs out and goes home | The shell checks sign-in; a failed load shows the table's error with Retry |
| Only the first 10 posts (no `limit` sent; the server's default) | The newest 200; a note says so when there are more |
| — | **Drawer** (new): `?blog=<id>`, `?open=<id>` maps to it. Cover, excerpt, status, author, public link, categories, tags, read time, published / created / updated |

**Publish / unpublish:** the old list had none, so none was added. The
editor sets the status, as before.
