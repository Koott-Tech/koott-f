# Clients page and client drawer: parity with the old pages

Admin redesign S3.2. The old Users page (`src/app/admin/users/page.js`, 658
lines, also served at `/operations/clients`) became **Clients**
(`ClientsPage.jsx`), and the admin **Client timeline** page
(`/admin/timeline`) moved into the client drawer (`ClientDrawer.jsx`). The
URL `/admin/users` is kept; `/admin/timeline` redirects to it.
`/operations/timeline` and `ops/ClientTimeline.jsx` are unchanged.

## Old Users page

| Old | New | Notes |
|---|---|---|
| Header "Users Management" with a count chip | "Clients" heading; the table footer says "Showing N of M clients" | |
| Add User button (header and empty state) | **New client** button (header and empty state) → `ClientForm` drawer | POST `/admin/users`, same body |
| Search by name or email, debounced 300 ms | Search field in the table toolbar, debounced 400 ms, kept in the URL as `?search=` | Server search (first, last, child name, email) as before |
| Client-side re-filter of the loaded page by the typed words | Dropped | The server already searches; the list shows what it returns |
| 10 per page with wheel pagination | Infinite scroll, 50 at a time | `useInfiniteList` |
| Columns: name, email, phone | Name (with the child's name and age), email, phone, joined | |
| ⋮ View Details (profile modal: ID, email, phone, came from, child, member since, "Active") | Row click or ⋮ **View details** → client drawer | Name, email, phone and "client since" in the header; came from under Lead source; History has the record's changes. The modal's "Active" chip was static and is dropped |
| ⋮ Bookings history (`ClientBookingsHistoryModal`) | Drawer: **Recent sessions** (last 10, each opens its booking) and "All N bookings" → Bookings page `?status=all&client_id=<id>` | |
| ⋮ Edit (`UserModal`) | ⋮ **Edit** (table and drawer) → `ClientForm` drawer | PUT `/admin/users/:userId`, same body. Blank child fields keep what is saved, as before |
| Edit Profile button in the profile modal | Drawer ⋮ **Edit** | |
| ⋮ Delete with a plain confirm ("This action cannot be undone") | ⋮ **Delete** with a typed confirm (the client's name, or DELETE) | DELETE `/admin/users/:userId`. Shown to admins only: the server allows delete to admins only (Operations saw a failing button before) |
| — (new, story 5.10) | ⋮ **New password…** (row, drawer) → a confirm → the password, shown once | POST `/admin/users/:userId/new-password`. Shown to admins only |
| "Deleting…" spinner in the row | The confirm's "Deleting…" pending state; the row leaves the list on success | |
| Active account checkbox in the form | Dropped | The backend ignores `is_active` on create and update |
| Password: required on create, optional on edit, "min 6" hint | Same, with the backend's real rules checked before sending (8+ characters, upper and lower case, a number, a symbol) | The server still checks |
| Phone: country code + number; blank sent "+91" | Same picker (preset codes or a custom code); a blank number sends an empty phone | |
| In-page sign-in and role check (admin, operations) | The admin shell and the Operations layout check it | |
| — | **Export CSV** of the current search | `/admin/users?role=client&search=…&format=csv` |
| — | `?open=<id>` (⌘K, inbox, links) and `?client=<id>` open the drawer | clients.id or users.id |

No filter panel or saved views: `GET /admin/users` takes only `role`
(always `client` here), `search`, `page`, `limit` and `light`, so search is
the only filter.

## Old Client timeline page (`/admin/timeline`)

| Old | New |
|---|---|
| Search a client, pick from the matches | Clients table search, then click the row (or ⌘K, or any client name) |
| `?client=<users.id>` in the URL | `/admin/timeline?client=<id>` redirects to `/admin/users?client=<id>`, which opens that client's drawer |
| Name, email, phone | Drawer header |
| Sessions / paid / tasks counts | **Overview** stat cards: sessions, completed, paid (count and amount), no-shows, cancelled. Tasks are still in the timeline |
| WhatsApp and Call buttons | Drawer header actions |
| Came from box | **Lead source** (the same `CameFromBox`) |
| Events, newest first, task events link to the task | **Timeline**, the same events; task events link to `/admin/tasks?task=<id>` (`/operations/tasks` on Operations pages) |
| — | Next session, packages with use, payments, lead notes, History |
