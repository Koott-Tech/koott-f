# Highlights and Traffic (S7.2 part 1): parity with the old /marketing tabs

| Old (MarketingDashboard tabs) | Now |
|---|---|
| Highlights tab | `/marketing` (HighlightsPage), kit page |
| Traffic tab | `/marketing/traffic` (TrafficPage), kit page, in the nav |
| Date range, custom dates, comparison (sessionStorage) | Range control in the page header; in the URL (`range`, `from`, `to`, `compare`, `env`), remembered for the session |
| Data environment select (localStorage) | Same control, `env` in the URL |
| "Almost there" on 503 NOT_MIGRATED | Same (meta or report) |
| Live card + pop-up corner, 10 s poll | Live card polls every 10 s while the tab is visible; the corner feed and pop-ups stay in the old dashboard (`/marketing/sections?section=live`) |
| "View Report" buttons (in-page) | Links to `/marketing/sections?section=report:<k>` (old dashboard, same report) |
| "Go to Traffic Overview" | "Go to Traffic" link, carries the range |
| Real-time, Live feed, Reports, Bookings & slots, Edit pages tabs | `/marketing/sections` (old dashboard, not in the nav; "Reports & more" button) until wave 3 |
| Hand-drawn area, columns, donut, bar list, sparkline | recharts / HTML (charts.jsx, StatCard) |
| World map, heatmap | Custom SVG / grid kept (D23), token colours |
