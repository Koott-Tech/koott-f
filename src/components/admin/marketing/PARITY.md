# /marketing analytics (S7.2): parity with the old dashboard

The old `/marketing` was one page (`MarketingDashboard.jsx`) with a tab row and
the sections from `MarketingReports.jsx`, `Operations.jsx` and
`ContentPages.jsx`. Each section is now its own kit page and nav item (D22), on
the shared frame in `AnalyticsFrame.jsx`. The old files and the
`/dev/marketing-preview` route are deleted; the preview's sample answers live on
in `__fixtures__/sampleReports.js` for the tests.

## Sections

| Old tab / place | Now |
|---|---|
| Highlights tab | `/marketing` (HighlightsPage) |
| Real-time tab (report `realtime`) | `/marketing/real-time` (RealTimePage): active now, sessions in the window, per-minute chart, pages, sources, the sessions table |
| Live feed tab (live corner panel) | `/marketing/live` (LiveFeedPage): the feed, Pause / Resume, new events announced politely |
| Traffic tab | `/marketing/traffic` (TrafficPage) |
| Reports tab (All Reports) | `/marketing/reports` (ReportsPage): kit cards by group |
| One report (`report:<k>`) | `/marketing/reports/<k>` (ReportPage); unknown name → "Report not found" |
| Bookings & slots tab | `/marketing/bookings` (BookingsPage) |
| Edit pages tab | `/marketing/pages` (EditPagesPage) |
| Tab row, "Reports & more" button, `/marketing/sections` | Gone: the nav has every section. `/marketing/sections?section=…` redirects (next.config.mjs): `report:realtime` → real-time, `report:<k>` → reports/<k>, `reports`, `ops` → bookings, `pages`, `live`, none → reports; the range passes through. `/marketing/reports/realtime` → real-time. |

## Shared controls

| Old | Now |
|---|---|
| Date range, custom dates, comparison (sessionStorage) | Range control in the page header; in the URL (`range`, `from`, `to`, `compare`, `env`), remembered for the session. Real-time and Live feed show only the data environment; Bookings & slots only the dates |
| Data environment select (localStorage) | Same control, `env` in the URL |
| "Almost there" on 503 NOT_MIGRATED | Same. Bookings & slots shows anyway (it reads bookings, not the analytics tables), as before |
| Last section opened (localStorage `koott-mk2`) | Not needed: each section has its own URL |
| "View Report" buttons | Links to `/marketing/reports/<k>`, with the range |

## Reports (ReportView)

| Old | Now |
|---|---|
| "All Reports" crumb | "All reports" link |
| Per-report options (group by, attribution, device, source, stage, outcome, window) | Same selects in the report's toolbar card |
| Measure select | "Measure" in the chart card's header |
| Hand-drawn area chart, bars, map, 24 × 7 heat map, funnel, vitals cards | TrendChart / BarList (recharts and kit), WorldMap + MapScale, Heat24 (token colours), funnel bars and vitals cards in tokens |
| Sortable table, Summary row, 50 rows then "Show more" | AdminTable (ReportTable): click a header to sort (aria-sort), Summary first row, 50 rows then 50 more as it scrolls |
| Export CSV (⤓) | AdminTable's Export CSV: every row and column |
| View report definitions (overlay) | Same, in a drawer |
| Visitor Journeys: row → session timeline (overlay) | Row → timeline in a drawer (`report/journeys?session=`) |
| Custom report: group-by and event chips, open / save a saved report (`GET/POST /marketing/saved`) | Same |
| Real-time refreshed every 20 s, even in a background tab | Every 20 s only while the tab is visible (RealTimePage) |

## Live

| Old | Now |
|---|---|
| Live pill + pop-up toasts on every section, "Mute pop-ups" (localStorage) | Highlights' live card (10 s, visible tab only) and the Live feed page with Pause. The pop-ups are not carried over: there is no single dashboard page left for them to float over |
| Live corner panel (last 20 events, "ago") | Live feed page (same events, "ago" refreshes every 15 s without a request) |

## Bookings & slots (Operations)

| Old | Now |
|---|---|
| Breadcrumb All of Koott › team › therapist, Team and Therapist selects | Same |
| KPI tiles with ⓘ hints | StatCards; the hint text is under each value |
| Booking time / session time columns, busiest band | ColumnChart + "Busiest" line, each |
| Available by day, how far ahead slots open, tracking note | TrendChart (Total, Bookable), BarList, same note |
| Teams / therapists table with "View more" | AdminTable; "View more" or the row drills down |
| Slot opening history (first 100) | AdminTable: every opening the API sends (up to 500), 50 at a time |

## Edit pages (ContentPages)

| Old | Now |
|---|---|
| Six summary tiles | StatCards |
| Search and filter chips (All, Needs work, Missing metadata, Hidden from Google) | AdminTable search and toggle chips |
| Table with Content and SEO buttons | AdminTable; the row opens SEO (Content for system pages) |
| SEO editor: fields with counters, Google preview, checklist, Save | Same, in kit fields and cards. The Google preview keeps Google's colours (#1A0DAB, #4D5156), an intentional exception. The live score is asked only after an edit (the page's own answer already has one) |
| Content → SitePageEditor | Same editor, unchanged |
