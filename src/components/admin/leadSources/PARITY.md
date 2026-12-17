# Lead sources: what the old page had, and where it is now

Admin redesign Phase 5. The old page was
`src/components/marketing/LeadSourcesReport.jsx`, used by
`/admin/lead-sources` and `/marketing/lead-sources`. Both routes now render
`LeadSourcesPage` from this folder. The old file was removed in Phase 6.

**Data:** `GET /api/leads/sources?from=&to=` (`allowRoles('operations',
'marketing')`, so Admin, Operations and Marketing). One request per range,
kept 30 s; then one for the period before (same number of days), for the
change on the stat cards. Refresh asks again. No polling.

| Old page | Now |
|---|---|
| Range select: 30 / 90 days / 12 months (not in the URL) | Filter panel "Period": Last 30 days / Last 90 days (default) / Last 12 months / **Custom dates** (new, a date range). In the URL (`?period=`, `?from=&to=`); saved views (`page=lead-sources`) |
| Per-source table with a bar per row | Stat cards (leads, contacted, converted, paying, lead → paying, each vs the period before), a **chart** of leads and paying per source (recharts, theme colours), and the per-source table in `AdminTable` (adds a Lost column) |
| — | **CSV** (new): `exportUrl` `/leads/sources?from=&to=`; the per-source table only |
| Why leads were lost | Same card |
| Paid bookings by channel (with a revenue bar, totals) | Same table, same bar and totals |
| Leads by channel (with the tracking note) | Same table and note |
| Loading… / error text | Skeleton; an error with Try again; a failed reload keeps the last report on screen with the error above it |

**Marketing:** the same page, same features. Marketing may call
`/leads/sources` (and its CSV) and `/admin/views` (the "Saved views" rule
in koott-b `utils/staffRoles.js`), so nothing is hidden for them. The portal's
layout loads BoardUI's sheet (`@/styles/board/admin.css`, once: story 16.1, CM-21).
