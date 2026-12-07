# Event results: what the old page had, and where it is now

Admin redesign S7.3. The old page was `src/components/marketing/EventResults.jsx`
(56 lines, deleted); `/marketing/event-results` now renders
`EventResultsPage` from this folder, a `KitPage` (its own `BoardRoot`).

**Data:** `GET /api/leads/event-results`, unchanged: one request, kept 30 s
(`useCachedLoad`); Refresh asks again. No polling. Search runs in the
browser. Operations, Marketing, admins and superadmins (the endpoint's
`allowRoles('operations', 'marketing')`); the page is in the marketing
shell, so Marketing, admins and superadmins open it. No CSV (the endpoint
has none).

| Old page | Now |
|---|---|
| Heading "Event results" | Same, as the `KitPage` title, with a one-line description |
| Table (desktop): event + date range, Registered, Attended, Became clients, Paying, Registered → paying | `AdminTable` with the same six columns (numbers right-aligned); it scrolls inside its card on phones |
| Cards (phones): title + "n registered · n attended · n clients · n paying" | The same table at every width (no separate phone layout) |
| "Loading…" | Skeleton rows; a failed load shows the table's error with Retry |
| Error line | The table's error (first load) or an alert above it (a failed Refresh) |
| "No event registrations yet." | The same, as the table's empty state |
| — | Stat cards: registered (and how many events), attended, became clients, paying, each with its share of registered. They follow the search |
| — | Search by event name or slug (`?q=`) |
| — | **Registrations** (row button, or a click on the row) opens `/marketing/event-registrations?event=<slug>`. Not for the "unknown" bucket |

Nothing was dropped. **Tab title:** "Event results".
