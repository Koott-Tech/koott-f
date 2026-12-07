# Documents: what the old page had, and where it is now

Admin redesign Phase 5. The old page was `src/components/hr/DocumentsPage.jsx`
(filter pills, a list with inline expiry inputs, one modal). It served three
routes, and all three now render `DocumentsPage` from this folder:

- `/admin/documents` and `/hr/documents`: everyone's documents (HR, Admin).
- `/staff/documents`: "My documents", with `mine` set. The route loads
  BoardUI's sheet itself, as `/hr` does.

The old file was removed in Phase 6.

**Data:** `GET /api/documents` (`documentsApi.list`): not paged; the server
caps it at 1,000, ordered by expiry. `expiry` (and `person` for HR / Admin)
go to the server, so the CSV matches those. Kind and the search run in the
browser. One request per server filter, kept 30 s (`useCachedLoad`, keyed
by the server query); Refresh asks again; add, edit and remove clear the
cache. No polling. HR and Admin also load the Tasks people list once per
visit (`usePeople`, as the old page did), for the Person filter and the
add form; the staff page doesn't.

**Who may call what** (koott-b `routes/hrExtras.js`,
`controllers/hrExtrasController.js`):
- `GET /documents`, `POST /documents`, `GET /documents/:id/file` and
  `PATCH /documents/:id` are open to any staff member.
  - The list and the file are the person's own unless they are HR or Admin.
  - `PATCH` is allowed for HR / Admin, or for a document you uploaded yourself.
  - Upload files under someone else only for HR / Admin.
- `DELETE /documents/:id` is `allowRoles('hr')`.
- Saved views (`/admin/views`) are open to HR and admins, not to staff.

**Staff self-service (`/staff/documents`, `mine`):**
- Only your own documents. The server returns only those to anyone but HR /
  Admin. The page also sends `person=<you>` if HR / Admin ever open it.
- No Person column, no Person filter (a `?person=` in the URL is ignored),
  no saved views (no `/admin/views` call), no people list.
- **Remove** is not offered (HR only; the server refuses it anyway).
- **Edit** shows only on documents you uploaded yourself. On one HR filed,
  the drawer says "HR filed this document. Ask HR to change it."
- **Add a document** files it under you (no "Whose document").
- **Export CSV** downloads your own list (the server applies the same rule).

**URL keys:** filters `q`, `expiry` (`attention`, `expired`, `soon`, `ok`,
`none`), `kind` (comma list), `person` (`user:<id>` /
`psychologist:<id>`, HR / Admin only); drawer `document=<id>`
(`?open=<id>` becomes `?document=`).

**CSV:** `exportUrl` = `/documents?<expiry, person>` (`adminApi.downloadCsv`
adds `format=csv`). Kind and the search are browser-only, so they aren't
in the CSV.

## Page

| Old page | Where it is now |
|---|---|
| Heading "Documents" (HR / Admin) or "My documents" | Same, with a one-line description. |
| "+ Add a document" | **Add a document** (header, and the empty state) → form drawer. |
| List rows: title · kind, person · file name, expiry chip with date | `AdminTable`: Document + kind, Person (HR / Admin), Expiry chip with date, File, Added. Rows open the drawer. Keyboard shortcuts (j/k, Enter, /, ?). |
| "Loading…" / error line | Skeleton rows / the table's error with Retry; a failed Refresh shows an alert above. |
| "No documents here." | Empty state ("No documents here yet." / "No documents match these filters." with **Clear filters**). |
| — | **Refresh**, **Export CSV**, filter panel, saved views (HR / Admin), search. |

## Filters

| Old page | Where it is now |
|---|---|
| Pills: All, Needs attention, Expired, Expiring in 30 days | Filter panel **Expiry** select: All, Needs attention, Expired, Expiring in 30 days, plus Valid and No expiry. Now sent to the server (`?expiry=`). |
| — | **Kind** checkboxes (browser), **Person** select (HR / Admin; server), search (title, person, file name; browser). |

## Actions

| Old page | Where it is now |
|---|---|
| Add modal: whose (HR / Admin, AssigneePicker, you by default), title, kind, expiry, file (PDF / Word / image, 15 MB) | **Add a document** form drawer: same fields (whose is a person search, you by default; expiry is a date picker; the file is checked for type and size before sending) → `POST /documents` (multipart). The list reloads. |
| Open (rows with a file): a new tab sent to the 5-minute link | **Open** (row primary action), **Open file** (⋮ menu, drawer primary action): same behaviour. |
| Inline expiry date input on every row (saved on change; refused by the server for a document HR filed, unless you are HR / Admin) | **Edit** (row primary action when there is no file, ⋮ menu, drawer) → form drawer: name, kind, expiry (with **Clear the expiry date**) → `PATCH /documents/:id`. Offered only where the server allows it. The row updates in place, with its expiry state worked out again. |
| Remove (HR / Admin) with `window.confirm` | **Remove…** (⋮ menu, drawer ⋮) → typed confirm (type the document's name) → `DELETE /documents/:id`. No Undo: the file is deleted from storage. |
| — | **Drawer** (`?document=`): person, kind, expiry, file, added. |
